# Twiggy Genie V9 requirements audit

This audit distinguishes implementation visible in the repository from requirements that cannot be verified without the official dataset or a live deployment. No test/build result is claimed unless run in this environment.

| Requirement | Status | Evidence / remaining gap |
|---|---|---|
| Official dataset (120 restaurants / 3,000 dishes) | FAIL | Bundled `data/menu.json` still contains 18 restaurants and 153 dishes. Official CloudFront URL could not be fetched in the build environment (DNS/network unavailable). No synthetic replacement was generated. |
| Dataset schema and Jain mapping | PARTIAL | Seeder now preserves missing Jain metadata as NULL rather than silently converting it to false. Actual official source schema still needs inspection and mapping. |
| Exactly eight required MCP tools | IMPLEMENTED IN SOURCE | `server.ts` registers `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`. Runtime MCP client verification remains to be run. |
| Independent restaurant discovery | PARTIAL | Restaurant grouping is not restricted by dish text/price/spice query, but it still derives restaurant availability/safe-dish counts from menu rows. |
| Distance-based ETA | PARTIAL | Shared ETA helper exists. Bundled data has no coordinates, so demo uses explicitly estimated fallback ETA. |
| Evaluation runner | PARTIAL | Runner and 26 fallback cases exist. Official 40 intents and real agent/LLM behaviour are not covered. |
| Order tracking / SSE | PARTIAL | Order events are database-backed and polled by SSE; cart events still use in-memory EventEmitter. Browser and multi-instance deployment tests remain unverified. |
| Approval / confirmation | PARTIAL | Preview/confirmation flow exists. Must be exercised end-to-end with the actual agent and MCP client. |
| Prompt injection resistance | NOT VERIFIED | No adversarial end-to-end agent test evidence. |
| Deployment | NOT DEPLOYED | No live deployment verification. |

## Dataset counts in this archive

- Restaurants: 18
- Dishes: 153

To seed a supplied dataset file, set `TWIGGY_DATASET_PATH=/absolute/path/to/menu.json` before `npm run seed`. The file must currently be normalized to the repository's `{ "restaurants": [...] }` format; inspect the source schema before mapping it. Set `TWIGGY_REQUIRE_OFFICIAL_DATASET=true` to make seeding fail unless it imports exactly 120 restaurants and at least 3,000 dishes.
