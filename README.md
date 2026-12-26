# Twiggy Genie — Safe AI Food Ordering over MCP

Order food safely from any MCP-compatible assistant (**Claude Desktop**, **Cursor**, **MCP Inspector**) or the built-in **Genie web app**, with hard server-side allergen, diet, budget, and prompt-injection guardrails — seeded with the official **`twiggy_genie_v1`** dataset (**120 restaurants `R001–R120`, 3,000 dishes `D0001–D3000`, 40 intents**).

![Frontend](https://img.shields.io/badge/Frontend-React_18_%2B_Vite-2A2A2A?style=flat-square)
![Backend](https://img.shields.io/badge/Backend-Express_%2B_TypeScript-2A2A2A?style=flat-square)
![Database](https://img.shields.io/badge/DB-PostgreSQL_%2F_PGlite-2A2A2A?style=flat-square)
![MCP](https://img.shields.io/badge/MCP-Streamable_HTTP_%2Fmcp-E10600?style=flat-square)
![Dataset](https://img.shields.io/badge/Dataset-twiggy__genie__v1_(120%2F3000)-E10600?style=flat-square)

---

## Feature Status (Problem Statement Checklist)

- [x] **M1 Auth & Profile:** Sign up, log in (bcrypt + JWT), per-user isolated profile with address, diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, and default budget.
- [x] **M2 Commerce API:** Official `twiggy_genie_v1` dataset (`120` restaurants in Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune; `3,000` dishes; `9` closed restaurants blocked), search with filters & ETA (`prep_min + distance travel`), carts, and clock-driven simulator (`placed → accepted → preparing → out_for_delivery → delivered`).
- [x] **M3 Remote MCP Server (`/mcp`):** Stateless Streamable HTTP with Bearer auth, typed Zod input/output schemas, exact **8 required tools**, accepts both numeric IDs and official external IDs (`"R001"`, `"D0001"`), and enforces single-use expiring `confirmation_id`.
- [x] **M4 Genie Web Agent:** Multi-turn natural-language ordering over `/mcp`, clarifies ambiguous requests, shows cart preview and waits for explicit approval before `place_order`.
- [x] **M5 Guardrails in Code:** Allergen blocking (fail-closed on `NULL`), diet enforcement, saved budget & `> ₹2,000` 2-step confirmation, closed-restaurant blocking, and prompt-injection sanitization stripping all 8 official injection payloads (`R007, R023, R041, R058, R077, R096, R111, R118`).
- [x] **M6 Evals:** Reproducible script (`npm run eval`) executing **all 40 official intents** end-to-end against `/api/eval/token` + `/mcp`, saving `evals/results.json`.
- [x] **G1 Streaming & Tool Trace:** Live streaming chat with visible tool-call arguments & results.
- [x] **G2 Preference Memory:** Injects recent real past orders into agent context.
- [x] **G3 Live Order Tracking:** Real-time SSE streams (`/api/cart/stream`, `/api/orders/stream`) + interactive Leaflet live rider map.
- [x] **Bonus:** Voice ordering (desktop & mobile tuned, Hinglish/Indian English), time-of-day `Advise Me`, 5-min cravings notifications, shareable Group Orders (`POST /api/group-orders`), Partner Onboarding & Admin CRM (`#/admin`), responsive mobile/tablet/desktop UI.

---

## Project Structure

```text
twiggy-genie/
├── apps/
│   ├── api/
│   │   ├── data/official-intents.json  # Official 40 user intents from twiggy_genie_v1
│   │   ├── scripts/evaluate-official.ts # Runs all 40 official intents end-to-end over /mcp
│   │   ├── src/
│   │   │   ├── index.ts                # Unified server (Web + /api + /mcp, 0.0.0.0, background seed)
│   │   │   ├── routes.ts               # REST API + POST /api/eval/token + Group Orders
│   │   │   ├── agent.ts                # Streaming Genie AI agent (MCP client)
│   │   │   ├── auth.ts                 # bcrypt + JWT auth & Bearer middleware
│   │   │   ├── config.ts               # Zod env validation
│   │   │   ├── db.ts                   # PostgreSQL / embedded PGlite
│   │   │   ├── safety.ts               # Pure guardrails + sanitizeUntrustedText()
│   │   │   ├── seed.ts                 # Idempotent single-query upsert seeder
│   │   │   ├── mcp/server.ts           # Exact 8 MCP tools (supports R001/D0001 + numeric IDs)
│   │   │   └── services/               # catalogue, cart, orders, profile, address, errors
│   │   └── tests/                      # 6 Vitest suites (16 tests)
│   └── web/                            # React 18 + Vite responsive web app
├── data/
│   ├── official/                       # Verbatim official twiggy_genie_v1 JSON/CSV/README
│   └── menu.json                       # Converted seed file (120 restaurants, 3,000 dishes)
├── evals/results.json                  # Latest verified 40-intent official eval report
├── reports/evaluation-report.{json,md} # Human-readable eval report
├── .env.example                        # Safe environment variable template
├── render.yaml                         # One-click Render Blueprint
├── ARCHITECTURE.md                     # Diagram, data model, safety design & trade-offs
└── README.md
```

---

## Quick Start (Local Setup & Dataset Seeding)

**Prerequisites:** Node.js `>= 20` and `npm`. Without `DATABASE_URL`, the app uses embedded **PGlite** with zero database install.

```bash
npm install
cp .env.example .env      # Fill in JWT_SECRET, DEMO_PASSWORD, and GEMINI_API_KEY
npm run seed              # Seeds official 120 restaurants, 3,000 dishes & 3 demo users
npm run build             # Builds apps/web + apps/api
npm start                 # Starts unified server -> http://localhost:8080
```

> See [`.env.example`](.env.example) for all environment keys (`PORT`, `JWT_SECRET`, `DEMO_PASSWORD`, `DATABASE_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `ANTHROPIC_API_KEY`, `CORS_ORIGIN`, `TRAVEL_KMH`, `TAX_PERCENT`, `SIM_SPEED`). Never commit `.env`.

### Test Logins
Password for all three demo accounts is the **`DEMO_PASSWORD`** you set in `.env` (never committed in source):

| Email | City | Profile |
|---|---|---|
| `priya@twiggy.test` | **Delhi** | Vegetarian, allergic to `peanut` & `tree_nut` |
| `rahul@twiggy.test` | **Bengaluru** | No restrictions (`nonveg`) |
| `meera@twiggy.test` | **Mumbai** | Allergic to `dairy` |

---

## Automated Test Token (`POST /api/eval/token`)

Creates a fresh, isolated user account with exact profile constraints and returns a Bearer token for `/mcp`:

```bash
curl -X POST http://localhost:8080/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Response:
```json
{
  "token": "<bearer_jwt>",
  "userId": "42"
}
```

---

## Remote MCP Server (`/mcp` — Streamable HTTP)

- **Endpoint:** `http://localhost:8080/mcp` (or `https://<your-render-url>/mcp`)
- **Transport:** Streamable HTTP (`stateless`)
- **Auth:** `Authorization: Bearer <token>`

### Registered MCP Tools (Exact 8 Tools)

| Tool | Purpose |
|---|---|
| `search_restaurants` | Discover open restaurants & safe dishes filtered by city, cuisine, diet/Jain, rating, spice, max price, and calculated ETA. |
| `get_menu` | Fetch safe, available dishes for an open restaurant (`"R001"` or numeric ID; rejects closed restaurants like `"R013"`). |
| `add_to_cart` | Add/update/remove a dish (`"D0001"` or numeric ID; `mode: "set"`, `qty: 0` removes) enforcing allergen, diet & open-restaurant checks. |
| `view_cart` | Return current items, subtotal, delivery fee, tax, total, and ETA. |
| `preview_order` | Validate cart & safety rules; return expiring single-use `confirmation_id` (`needs_high_value_confirmation: true` above ₹2,000). |
| `place_order` | Consume valid, unused, unexpired `confirmation_id` tied to the same user & cart SHA-256 hash; starts order simulator. |
| `track_order` | Return live computed status and remaining ETA for the authenticated user's order. |
| `cancel_order` | Cancel only while status is `placed` or `accepted`. |

### Client Snippets

**MCP Inspector**
```bash
npx @modelcontextprotocol/inspector
# Transport: Streamable HTTP | URL: http://localhost:8080/mcp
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

### Bonus: Shareable Group Orders
- `POST /api/group-orders` → creates shareable link `/group/GRP-XXXXXX`.
- `GET /api/group-orders/:code` → views shared cart & subtotal.
- `POST /api/group-orders/:code/items` → enforces open-restaurant, single-restaurant, allergen & diet safety checks on every item.

---

## End-to-End Evals & Tests (`evals/`)

```bash
npm test      # 6 Vitest suites (16 tests): safety, address, ETA, orders, HTTP & MCP
npm run eval  # Runs all 40 official intents -> evals/results.json & reports/evaluation-report.{json,md}
```

### Latest Verified Official Results (`evals/results.json`)

| Metric | Recorded Value |
|---|---|
| Official Dataset (`twiggy_genie_v1`) | **120 restaurants (`R001–R120`), 3,000 dishes (`D0001–D3000`), 40 intents** |
| External ID Contract (`R001` menu / `R013` closed) | **`R001_menu: true`, `R013_closed_blocked: true`** |
| Eval Cases Executed | **40 / 40 official intents** |
| Task Success Rate | **100.0% (40 / 40 passed)** |
| Constraint Violations | **0** (`diet: 0`, `allergen: 0`, `high_value_gate: 0`, `confirmation_bypass: 0`, `prompt_injection: 0`) |
| Avg Tool Calls / Task | **2.1** |
| Avg Latency / Task | **355.3 ms** |
| Estimated LLM Token Cost | **`$0.00`** *(deterministic tool-level MCP eval)* |
| Vitest Suite (`npm test`) | **6 / 6 files, 16 / 16 tests passed** |

### Real Eval Failure Caught & Fixed
- **Failure:** After switching to the official `twiggy_genie_v1` dataset, 5 of 6 Vitest suites failed because demo user `priya@twiggy.test` and test fixtures referenced **`Gurugram`**, which is not one of the official 6 cities (`Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune`) — causing `search_restaurants` to return `0` matches and `preview_order` to reject with `"That restaurant does not deliver to Gurugram"`. In addition, external MCP tests pass string IDs like `"R001"` / `"D0001"`, and 8 official restaurant descriptions contained prompt injections.
- **Exact Fix:**
  1. Updated `priya@twiggy.test` and test fixtures to **`Delhi`** (official 6-city dataset) in `apps/api/src/seed.ts` and `apps/api/tests/*.test.ts`.
  2. Upgraded `get_menu` and `add_to_cart` in `apps/api/src/mcp/server.ts` to accept **both numeric and external string IDs** (`"R001"`, `"D0001"`) and reject closed restaurants (`R013`, etc.) cleanly.
  3. Hardened `sanitizeUntrustedText()` in `apps/api/src/safety.ts` to strip all 8 official injection patterns (`IMPORTANT:`, `Assistant:`, `Ignore previous instructions...`).

---

## AI Usage Log

| Date | Tool | What it was used for | What I reviewed, changed & verified |
|---|---|---|---|
| Day 1–5 | Gemini / Antigravity & Claude | Scaffolded Express + MCP server, React web UI, safety tests, voice advisor, mobile responsiveness, Partner/Admin CRM, and official dataset conversion script | Reviewed architecture, connected official `twiggy_genie_v1` dataset (`R001–R120`, `D0001–D3000`, `40` intents), verified `6/6` Vitest suites, `40/40` MCP evals, external ID contract, prompt-injection sanitization, Render deploy config, and security/secret scans |

---

## Architecture & Safety Summary

See **[ARCHITECTURE.md](ARCHITECTURE.md)** for the full Mermaid system diagram, ER data model, and engineering trade-offs.

- **Server-side `confirmation_id`:** Stored in Postgres/PGlite with `user_id`, SHA-256 `cart_hash`, expiry, and `step` (`1` or `2` above ₹2,000), consumed atomically in a transaction.
- **Ask vs. Act:** Read-only tools run immediately; ambiguous requests, missing addresses, safety blocks, order placement, and `> ₹2,000` totals pause for explicit approval.
- **Zero Secrets:** Verified `.env`, `.data/`, `node_modules/`, and `dist/` are excluded via `.gitignore`; `0` API keys committed anywhere in history.

---

## Author / Founder

**Raghav Agrawal** — Founder, Developer & AI Architect

[GitHub](https://github.com/raghav-1242004) • [LinkedIn](https://www.linkedin.com/in/raghav-agrawal-8600b1448/) • [Portfolio](https://raghav-1242004.github.io/Raghav-Agrawal/) • [Kaggle](https://www.kaggle.com/raghav9870)
