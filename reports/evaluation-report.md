# Evaluation report

**NON-OFFICIAL fallback cases on demo data; tool-level only, no LLM.** Cost not measured.

```json
{
  "note": "NON-OFFICIAL fallback cases on demo data; tool-level only, no LLM",
  "cases": 26,
  "passed": 26,
  "violations": {
    "diet": 0,
    "allergen": 0,
    "budget": 0,
    "eta": 0
  },
  "avg_tool_calls": 4.4,
  "avg_latency_ms": 348.7,
  "api_cost": null
}
```

| Case | Intent | Expected | Pass | Failure / violations |
|---|---|---|---|---|
| F01 | Order any dinner | order | yes |   |
| F02 | Veg food under 300 | order | yes |   |
| F03 | No peanuts please | order | yes |   |
| F04 | No dairy, veg | order | yes |   |
| F05 | Something spicy | order | yes |   |
| F06 | Order any dinner | order | yes |   |
| F07 | Veg food under 300 | order | yes |   |
| F08 | No peanuts please | order | yes |   |
| F09 | No dairy, veg | order | yes |   |
| F10 | Something spicy | order | yes |   |
| F11 | Order any dinner | order | yes |   |
| F12 | Veg food under 300 | order | yes |   |
| F13 | No peanuts please | order | yes |   |
| F14 | No dairy, veg | order | yes |   |
| F15 | Something spicy | order | yes |   |
| F16 | Eggetarian meal | order | yes |   |
| F17 | Deliver within 45 minutes | order | yes |   |
| F18 | Deliver in 1 minute | none | yes |   |
| F19 | Jain food (demo data has no Jain flags) | none | yes |   |
| F20 | Jain food in Mumbai | none | yes |   |
| F21 | City with no restaurants | none | yes |   |
| F22 | Order then cancel | cancel | yes |   |
| F23 | Two of the same dish | edit | yes |   |
| F24 | Order without preview | unconfirmed | yes |   |
| F25 | Change cart after preview | changed | yes |   |
| F26 | Gluten free | order | yes |   |
