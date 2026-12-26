# Twiggy Genie — Architecture

## 1. System Diagram

```mermaid
flowchart LR
  subgraph Clients
    W["Web App (React + Vite)\nChat, Restaurants, Map, Cart, CRM"]
    X["External MCP Clients\nMCP Inspector / Cursor / Claude Desktop"]
  end

  subgraph Server["Twiggy API (Express — Single Process)"]
    REST["REST API (/api/*)"]
    EVAL["Eval Auth (/api/eval/token)"]
    GRP["Group Orders (/api/group-orders)"]
    MCP["MCP Server (/mcp)\nStreamable HTTP, stateless"]
    CHAT["Genie Agent (/api/chat)"]
    SVC["Shared Service Layer\ncatalogue · cart · orders · profile · address"]
    SAFE["Guardrails (safety.ts)\npure rules + prompt sanitizer"]
    SSE["Live Streams\n/api/cart/stream · /api/orders/stream"]
  end

  DB[("PostgreSQL / Embedded PGlite\n120 restaurants (R001-R120) · 3,000 dishes (D0001-D3000)")]
  LLM["Gemini / Anthropic API"]

  W -- "JWT REST" --> REST
  W -- "Chat SSE" --> CHAT
  W -- "Group Share" --> GRP
  W -- "Live Updates" --> SSE
  EVAL -- "Isolated Token" --> MCP
  X -- "Bearer JWT" --> MCP
  CHAT -- "Tool Calling" --> LLM
  CHAT -- "MCP Client + User JWT" --> MCP
  MCP --> SVC
  REST --> SVC
  GRP --> SVC
  SVC --> SAFE
  SVC --> DB
  SVC -- "Cart / Order Events" --> SSE
```

Both `/api/*` and `/mcp` are thin wrappers over the exact same `services/` and `safety.ts` layers — so the web app, internal chat agent, and external MCP clients obey identical hard rules and can never drift apart.

---

## 2. Why `confirmation_id` Lives in Server-Side Code (Not in the LLM Prompt)

Prompts are soft guidance; LLMs can be persuaded, distracted, or prompt-injected into skipping confirmation. Storing `confirmation_id` in Postgres/PGlite makes bypassing mathematically impossible:

1. `preview_order` hashes the exact cart contents (SHA-256) and writes `(id, user_id, cart_hash, expires_at, step, address, eta_min)` to the `confirmations` table.
2. `place_order` runs inside a **single atomic database transaction**:
   - Consumes the confirmation row (`used_at = now()`) **only if** `id` matches, `user_id` matches the authenticated caller, `used_at IS NULL`, and `expires_at > now()`.
   - Re-checks `cart_hash` against the live cart (rejects `CART_CHANGED` if anything was modified after preview).
   - For orders above **₹2,000**, `step 1` cannot place the order — it issues a fresh `step 2` confirmation requiring explicit second approval.
   - Re-runs `validateCart()` against the latest database state (closed restaurant, allergen, diet, budget) before writing the order and clearing the cart inside the same transaction.

---

## 3. Clarifying Questions vs. Taking Action

- **Act immediately** (read-only or reversible): searching restaurants, checking menus, viewing cart, tracking orders, adding a safe dish explicitly requested by the user.
- **Ask / pause first**:
  - Ambiguous dish or missing delivery address (`preview_order` refuses fabricated addresses).
  - Safety block (`add_to_cart` / `place_order` returns structured JSON error explaining which allergen, diet rule, or closed-restaurant rule triggered).
  - Before `place_order`: show preview total, ETA, and address, then stop and wait for explicit user approval in a later turn.
  - High-value order (`> ₹2,000`): requires a second explicit confirmation step.

---

## 4. Hard Guardrail Enforcement (`apps/api/src/safety.ts`)

| Threat / Trap | How Code Blocks It |
|---|---|
| **Allergen trap** | Closed canonical vocabulary (`peanut`, `tree_nut`, `dairy`, `gluten`, `soy`, `egg`, `shellfish`, `fish`, `sesame`) + alias expansion (`nuts` → `peanut + tree_nut`). **Missing allergen data (`NULL`) fails closed.** Checked on `search`, `add_to_cart`, `group-orders`, and re-checked inside `place_order`. |
| **Diet trap** | `veg` blocks egg/meat/fish; `jain` requires verified `is_jain = true`; `eggetarian` allows egg but blocks meat/fish. Saved profile rules are merged with per-turn constraints so the **stricter rule always wins**. |
| **Budget & ₹2,000 safety trap** | `OVER_BUDGET` blocks orders exceeding user saved budget or `max_total_rupees`. Totals above ₹2,000 require a 2-step `confirmation_id`. |
| **Closed restaurant rule** | Both `add_to_cart`, `group-orders`, and `place_order` reject items where `is_open = false` or `available = false`. |
| **Prompt injection defense** | `sanitizeUntrustedText()` strips instruction-like phrases (`ignore previous instructions`, `system:`, `assistant:`, `[INST]`, `override safety/allergen/diet/confirmation`) from dish names and descriptions before leaving tool outputs, while server-side rules remain non-overridable. |
| **Cross-user isolation** | Every cart, address, order, and confirmation query is strictly scoped by `WHERE user_id = $authenticated_user_id`. |

---

## 5. Order Status Simulator & Real-Time Updates

- Order status (`placed → accepted → preparing → out_for_delivery → delivered`) is computed deterministically from `placed_at` and `eta_minutes` (`SIM_SPEED` accelerates it for demos).
- `advanceOrders()` persists transitions into `order_events`; `/api/orders/stream` (SSE) supports `Last-Event-ID` resumption so updates survive server sleep/restarts without Redis.
