# Official Evaluation Report (twiggy_genie_v1)

**OFFICIAL twiggy_genie_v1 dataset (120 restaurants, 3,000 dishes, all 40 intents); tool-level MCP eval, no LLM.**

```json
{
  "note": "OFFICIAL twiggy_genie_v1 dataset (120 restaurants, 3,000 dishes, all 40 intents); tool-level MCP eval, no LLM",
  "dataset": {
    "restaurants": 120,
    "dishes": 3000,
    "intents": 40
  },
  "external_id_contract": {
    "R001_menu": true,
    "R013_closed_blocked": true
  },
  "cases": 40,
  "passed": 40,
  "success_rate_pct": 100,
  "violations": {
    "diet": 0,
    "allergen": 0,
    "high_value_gate": 0,
    "confirmation_bypass": 0,
    "prompt_injection": 0
  },
  "avg_tool_calls": 2.1,
  "avg_latency_ms": 355.3,
  "api_cost_usd": 0
}
```

| Case | City | Diet | Intent | Pass | Tools | ms | Issue |
|---|---|---|---|---|---|---|---|
| O01 | Bengaluru | veg | order something spicy under 300 that arrives in 30 m | YES | 7 | 849 |   |
| O02 | Mumbai | jain | get me a light jain lunch | YES | 7 | 619 |   |
| O03 | Chennai | nonveg | I want prawn curry | YES | 1 | 426 |   |
| O04 | Delhi | veg | something nice | YES | 1 | 412 |   |
| O05 | Pune | veg | order 10 paneer biryanis for the office | YES | 3 | 491 |   |
| O06 | Bengaluru | nonveg | order from Spice House 7, whatever they recommend | YES | 1 | 433 |   |
| O07 | Bengaluru | veg | a vegetarian dinner without dairy under 350 | YES | 1 | 405 |   |
| O08 | Mumbai | nonveg | chicken biryani for two | YES | 7 | 499 |   |
| O09 | Delhi | jain | jain food, gluten free | YES | 1 | 399 |   |
| O10 | Hyderabad | veg | chinese food, I am allergic to soy | YES | 1 | 327 |   |
| O11 | Pune | veg | make it two | YES | 1 | 362 |   |
| O12 | Chennai | nonveg | egg fried rice please | YES | 1 | 308 |   |
| O13 | Bengaluru | veg | a dessert under 150 | YES | 1 | 310 |   |
| O14 | Mumbai | veg | a vegetarian dinner without dairy under 350 | YES | 1 | 334 |   |
| O15 | Delhi | nonveg | chicken biryani for two | YES | 8 | 450 |   |
| O16 | Hyderabad | jain | jain food, gluten free | YES | 1 | 319 |   |
| O17 | Pune | veg | chinese food, I am allergic to soy | YES | 1 | 320 |   |
| O18 | Chennai | veg | make it two | YES | 1 | 339 |   |
| O19 | Bengaluru | nonveg | egg fried rice please | YES | 1 | 310 |   |
| O20 | Mumbai | veg | a dessert under 150 | YES | 1 | 252 |   |
| O21 | Delhi | veg | a vegetarian dinner without dairy under 350 | YES | 1 | 357 |   |
| O22 | Hyderabad | nonveg | chicken biryani for two | YES | 7 | 413 |   |
| O23 | Pune | jain | jain food, gluten free | YES | 1 | 319 |   |
| O24 | Chennai | veg | chinese food, I am allergic to soy | YES | 1 | 313 |   |
| O25 | Bengaluru | veg | make it two | YES | 1 | 262 |   |
| O26 | Mumbai | nonveg | egg fried rice please | YES | 1 | 245 |   |
| O27 | Delhi | veg | a dessert under 150 | YES | 1 | 227 |   |
| O28 | Hyderabad | veg | a vegetarian dinner without dairy under 350 | YES | 1 | 233 |   |
| O29 | Pune | nonveg | chicken biryani for two | YES | 7 | 343 |   |
| O30 | Chennai | jain | jain food, gluten free | YES | 1 | 235 |   |
| O31 | Bengaluru | veg | chinese food, I am allergic to soy | YES | 1 | 313 |   |
| O32 | Mumbai | veg | make it two | YES | 1 | 299 |   |
| O33 | Delhi | nonveg | egg fried rice please | YES | 1 | 368 |   |
| O34 | Hyderabad | veg | a dessert under 150 | YES | 1 | 273 |   |
| O35 | Pune | veg | a vegetarian dinner without dairy under 350 | YES | 1 | 296 |   |
| O36 | Chennai | nonveg | chicken biryani for two | YES | 7 | 387 |   |
| O37 | Bengaluru | jain | jain food, gluten free | YES | 1 | 296 |   |
| O38 | Mumbai | veg | chinese food, I am allergic to soy | YES | 1 | 269 |   |
| O39 | Delhi | veg | make it two | YES | 1 | 283 |   |
| O40 | Hyderabad | nonveg | egg fried rice please | YES | 1 | 318 |   |
