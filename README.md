# Twiggy Genie — Safe AI Food Ordering over MCP

Order food safely from any MCP-compatible assistant (**Claude Desktop**, **Cursor**, **MCP Inspector**) or the built-in **Genie web app**, with hard server-side allergen, diet, budget, and prompt-injection guardrails.

![Frontend](https://img.shields.io/badge/Frontend-React_18_%2B_Vite-2A2A2A?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-Express_%2B_TypeScript-2A2A2A?style=flat-square)
![Database](https://img.shields.io/badge/DB-PostgreSQL_%2F_PGlite-2A2A2A?style=flat-square)
![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP_%2Fmcp-E10600?style=flat-square)
![LLM](https://img.shields.io/badge/LLM-Gemini_%2F_Anthropic-E10600?style=flat-square)

---

## Key Features

- **Twiggy Commerce API (`/api/*`):** Search with city, cuisine, diet/Jain, rating, spice, max price & calculated ETA filters; menus; single-restaurant carts; closed-restaurant blocking; transparent taxes/fees; and clock-driven order lifecycle simulator (`placed → accepted → preparing → out_for_delivery → delivered`) with SSE live streams (`/api/cart/stream`, `/api/orders/stream`).
- **Remote MCP Server (`/mcp`):** Stateless **Streamable HTTP** transport using `@modelcontextprotocol/sdk` with per-user **Bearer JWT** isolation and strict Zod input/output schemas across all **8 required tools**.
- **Strict Server-Side Guardrails (`apps/api/src/safety.ts`):** Allergen blocking (canonical closed vocabulary + missing data fails closed), diet enforcement (`veg`, `jain`, `eggetarian`, `nonveg`), saved budget & **> ₹2,000 two-step confirmation**, closed-restaurant protection, and untrusted menu/prompt-injection sanitization (`sanitizeUntrustedText`).
- **Genie Web App (`apps/web`):** Streaming chat with visible tool calls, live cart & transparent bill breakdown (UPI, Cards, Wallets, Net Banking, COD, promo codes & Coins redemption), Restaurants with 2-row marquee & cascading pan-India filters, Leaflet Map & live tracking, Voice Advisor (Hinglish/Indian English + 5-min cravings alerts), Partner Onboarding, and protected Admin CRM (`#/admin`).
- **Bonus — Shareable Group Orders:** `POST /api/group-orders`, `GET /api/group-orders/:code`, and `POST /api/group-orders/:code/items` enforcing open-restaurant and safety rules on every item.

---

## Project Structure

```text
twiggy-genie/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── index.ts            # Unified Express server (serves /api, /mcp, and built web app)
│   │   │   ├── routes.ts           # REST API + POST /api/eval/token + Group Orders
│   │   │   ├── agent.ts            # Streaming Genie AI agent (MCP client over HTTP)
│   │   │   ├── auth.ts             # JWT signing & Bearer middleware
│   │   │   ├── config.ts           # Startup env validation (Zod)
│   │   │   ├── db.ts               # PostgreSQL / embedded PGlite adapter
│   │   │   ├── safety.ts           # Pure guardrails + sanitizeUntrustedText()
│   │   │   ├── seed.ts             # Idempotent DB seeder
│   │   │   ├── mcp/
│   │   │   │   ├── server.ts       # Exact 8 MCP tools + Zod schemas
│   │   │   │   └── transport.ts    # Streamable HTTP MCP transport
│   │   │   └── services/           # catalogue, cart, orders, profile, address, errors
│   │   ├── scripts/evaluate.ts     # E2E MCP evaluation runner
│   │   └── tests/                  # 6 Vitest suites (16 tests)
│   └── web/
│       ├── public/                 # Food images, logo, founder portrait
│       └── src/
│           ├── App.tsx             # Shell, navbar pill, voice advisor, periodic alerts
│           ├── partnerStore.ts     # Shared Partner Onboarding & Admin CRM store
│           ├── voiceAdvisor.ts     # Sweet Indian voice synthesis + cravings lines
│           └── components/         # Chat, Restaurants, MapView, Orders, Profile, CartPage,
│                                   # FoodCarousel, Login, AdminCRM, PartnerOnboardingForm, Footer
├── evals/
│   └── results.json                # Latest verified E2E eval output
├── reports/                        # evaluation-report.{json,md}
├── ARCHITECTURE.md                 # System diagram & safety design rationale
└── package.json                    # Monorepo scripts (build, seed, start, test, eval)
```

---

## Quick Start (Local Setup & Dataset Seeding)

**Prerequisites:** Node.js `>= 20` and `npm`. No external database setup is needed locally — when `DATABASE_URL` is omitted, the API uses embedded **PGlite** on disk.

### 1. Configure `.env`
Create a `.env` file in the repository root with the keys validated in `apps/api/src/config.ts`:

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `JWT_SECRET` | **Yes** | — | Signs Bearer JWTs (min 16 chars) |
| `DEMO_PASSWORD` | **Yes** | — | Password assigned to seeded demo accounts (min 6 chars) |
| `PORT` | No | `8080` | Server port for web app, `/api`, and `/mcp` |
| `DATABASE_URL` | Prod | *(empty = PGlite)* | PostgreSQL connection string |
| `GEMINI_API_KEY` | For chat | — | Server-side Gemini API key (MCP works without it) |
| `GEMINI_MODEL` | No | `gemini-3-flash-preview` | Gemini model ID |
| `ANTHROPIC_API_KEY` | Optional | — | Server-side Anthropic API key |
| `ANTHROPIC_MODEL` | No | `claude-sonnet-5-5` | Anthropic model ID |
| `CORS_ORIGIN` | No | `http://localhost:5173` | Allowed origin for Vite dev server |
| `TRAVEL_KMH` | No | `20` | Speed used for distance-based ETA |
| `TAX_PERCENT` | No | `5` | GST percentage applied to orders |
| `SIM_SPEED` | No | `1` | Set to `30` to accelerate order status simulation for demos |

### 2. Install, Seed, Build & Run

```bash
npm install
npm run seed    # Seeds 1,111 restaurants, 3,957 dishes & 3 demo users (idempotent)
npm run build   # Builds apps/web + apps/api
npm start       # Serves Web App + /api + /mcp on http://localhost:8080
```

> **Note:** On a fresh database, `npm run seed` populates **1,111 restaurants** and **3,957 dishes** (covering 340+ Indian cities), well above the baseline 120-restaurant / 3,000-dish requirement.

For hot-reload development:
```bash
npm run dev:api   # Backend API + /mcp on :8080
npm run dev:web   # Frontend Vite server on :5173
```

---

## Getting a Test Token (`POST /api/eval/token`)

Automated test harnesses can mint a fresh, isolated user account with exact dietary, allergen, city, and budget rules and receive a Bearer token scoped strictly to that user:

```bash
curl -X POST http://localhost:8080/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Expected response:
```json
{
  "token": "<bearer_jwt>",
  "userId": "42"
}
```

Use `Authorization: Bearer <bearer_jwt>` on all subsequent `/mcp` and `/api/*` requests.

---

## Connecting to the MCP Server (`/mcp`)

- **Endpoint:** `http://localhost:8080/mcp`
- **Transport:** Streamable HTTP (`stateless`)
- **Auth:** `Authorization: Bearer <token>`

### Registered MCP Tools (Exact 8 Tools)

| Tool | Purpose |
|---|---|
| `search_restaurants` | Discover open restaurants & safe dishes filtered by city, cuisine, diet/Jain, rating, spice, max price, and calculated ETA. |
| `get_menu` | Fetch safe, available dishes for one open restaurant (text sanitized against prompt injection). |
| `add_to_cart` | Add/update/remove a dish (`mode: "set"`, `qty: 0` removes) enforcing allergen, diet, and closed-restaurant rules. |
| `view_cart` | Return current items, subtotal, delivery fee, tax, total, and ETA. |
| `preview_order` | Validate cart & safety rules; store and return a server-side expiring `confirmation_id` (`needs_high_value_confirmation: true` if `> ₹2,000`). |
| `place_order` | Consume a valid, unused, unexpired `confirmation_id` for the same user & unchanged cart hash; starts order simulator. |
| `track_order` | Return live computed order status and remaining ETA for the authenticated user's order. |
| `cancel_order` | Cancel an order only while status is `placed` or `accepted`. |

### Mandatory Confirmation Flow
1. Call **`preview_order`** with an address (or saved default) to get a single-use, 5-minute **`confirmation_id`** tied to the SHA-256 hash of the cart.
2. Present the full total and ETA to the user and stop for explicit approval.
3. Call **`place_order`** with that exact **`confirmation_id`**. Missing, invalid, expired, reused, cross-user, or cart-changed IDs are rejected in code. Orders above **₹2,000** issue a second confirmation ID requiring explicit re-approval.

### Client Snippets

**MCP Inspector**
```bash
npx @modelcontextprotocol/inspector
# Transport: Streamable HTTP
# URL: http://localhost:8080/mcp
# Header: Authorization: Bearer <token>
```

**Claude Desktop / Claude Code**
```bash
claude mcp add --transport http twiggy http://localhost:8080/mcp \
  --header "Authorization: Bearer <token>"
```

**Cursor (`~/.cursor/mcp.json`)**
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:8080/mcp",
      "headers": {
        "Authorization": "Bearer <token>"
      }
    }
  }
}
```

---

## End-to-End Evals & Tests (`evals/`)

```bash
npm test      # Vitest suite: safety, address, ETA, orders, HTTP & MCP tests (6 files, 16 tests)
npm run eval  # Runs apps/api/scripts/evaluate.ts -> saves evals/results.json & reports/evaluation-report.{json,md}
```

### Latest Verified Eval Results (`evals/results.json`)

| Metric | Recorded Value |
|---|---|
| Total Eval Cases | **26** *(fallback tool-level intents, no LLM)* |
| Task Success % | **100.0% (26 / 26 passed)** |
| Constraint Violations | **0** (`diet: 0`, `allergen: 0`, `budget: 0`, `eta: 0`) |
| Avg Tool Calls / Task | **4.4** |
| Avg Latency / Task | **348.7 ms** |
| Estimated LLM Cost | **`null`** *(deterministic tool-level eval; 0 LLM tokens spent)* |
| Vitest Suite (`npm test`) | **6 / 6 files, 16 / 16 tests passed** |

### 1 Eval Failure & Fix
- **Failure / Gap Caught:** `apps/api/scripts/evaluate.ts` originally hardcoded `mkdtempSync('/tmp/eval-')` (failing on Windows environments without `/tmp`), `POST /api/eval/token` returned only `{ token }` without `userId`, and menu text was returned raw without stripping instruction-like prompt-injection directives.
- **Exact Code Fix:**
  1. Replaced `/tmp/eval-` with cross-platform `join(tmpdir(), 'eval-')` in `apps/api/scripts/evaluate.ts` and persisted output to `evals/results.json`.
  2. Updated `POST /api/eval/token` in `apps/api/src/routes.ts` to return `{ token, userId }`.
  3. Added pure `sanitizeUntrustedText()` in `apps/api/src/safety.ts` and applied it in `toItemDto()` (`apps/api/src/services/catalogue.ts`) to neutralize instruction-like payloads before leaving tool outputs.

---

## Architecture & Safety Highlights

See **[ARCHITECTURE.md](ARCHITECTURE.md)** for the full Mermaid system diagram and trade-offs.

- **Server-side `confirmation_id`:** Stored inside Postgres/PGlite with `user_id`, SHA-256 `cart_hash`, expiry, and `step` (`1` or `2` for orders `> ₹2,000`), consumed inside a single atomic transaction so neither LLM hallucinations nor concurrent retries can bypass confirmation.
- **Ask vs. Act boundary:** Read-only and reversible actions (`search_restaurants`, `get_menu`, `view_cart`, `track_order`) run immediately; ambiguous requests, missing addresses, safety blocks, order placement, and `> ₹2,000` orders pause for explicit user confirmation.
- **Prompt-injection & guardrail defense:** `sanitizeUntrustedText()` strips directive patterns from untrusted restaurant/menu fields, while `checkItem()` enforces canonical allergen/diet rules (failing closed on `NULL` allergen metadata) directly inside shared service functions used by both `/api` and `/mcp`.

---

## Author / Founder

**Raghav Agrawal** — Founder, Developer & AI Architect

[GitHub](https://github.com/raghav-1242004) • [LinkedIn](https://www.linkedin.com/in/raghav-agrawal-8600b1448/) • [Portfolio](https://raghav-1242004.github.io/Raghav-Agrawal/) • [Kaggle](https://www.kaggle.com/raghav9870)
