# Official dataset import status

The official dataset URL from the hackathon brief is:

`https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip`

The build environment could not resolve the external host, so the official archive could not be downloaded or inspected. The bundled demo dataset has **18 restaurants and 153 dishes**. These records have deliberately not been duplicated or relabelled as official data.

## Import once the official archive is available

1. Download and extract the official archive outside this repository.
2. Inspect its actual structure and field names. Do not assume the demo schema matches it.
3. Write/adjust a source-to-normalized mapping to produce `{"restaurants": [...]}` in the normalized format used by `data/menu.json` and `apps/api/src/seed.ts`.
4. Ensure the normalized data preserves source IDs and maps coordinates, diet flags, Jain verification, allergens, preparation time, prices and availability only where the source supports them.
5. Set `TWIGGY_DATASET_PATH` to the normalized JSON path and `TWIGGY_REQUIRE_OFFICIAL_DATASET=true`.
6. Run `npm run seed`. The seed command will fail if the imported count is not exactly 120 restaurants and at least 3,000 dishes.

Missing Jain metadata is stored as NULL. Jain filtering treats NULL as unverified and excludes it. Missing allergen metadata remains NULL and is rejected for users with allergen exclusions.
