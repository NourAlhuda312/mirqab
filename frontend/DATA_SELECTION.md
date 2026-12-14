# Dataset selection and availability

Use the layers button labeled **Data selection** in the workspace header, or open **Settings**. This screen inspects the metadata returned by `GET /v1/datasets`. It does not replace preview records or turn the schematic map into a live GIS map.

## Behavior

- The catalogue is loaded on demand when its panel is opened, then retained in memory across workspace navigation. The user can explicitly refresh it. Requests use `cache: no-store`; source/service-side data freshness remains the server's responsibility.
- Dataset and version are separate explicit choices. The frontend does not assume that the first version is the latest, or automatically select a replacement when the chosen version disappears.
- Availability labels preserve the server's `not_acquired`, `provisional`, `historical` and `verified_current` states. Metadata is not an independent field validation.
- `record_count: null` is displayed as unknown. An actual zero stays zero and is labeled as dataset records, not a claim that the corridor has no defects. Source IDs are displayed as original identifiers.
- Including historical evidence requires an explicit choice and does not relabel it as current. Changing the dataset/version resets this preference.
- Unavailable, loading, failed or ambiguous catalogues never fall back to demo records. A refresh withholds the previous active record while it is pending. Only an exact ID/version pair that still exists can be restored after a valid refresh.
- Empty/reserved identifiers and duplicate ID/version pairs are rejected as unusable catalogue responses. No original source document or domain schema is edited to repair them.
- Changing the selection, historical preference or catalogue revision changes the assistant's selection scope, cancelling old work and clearing the previous conversation view.

## Study area and live analysis remain gated

The current API does not supply approved AOI choices or bounds. The study-area selector is therefore visibly disabled; the frontend does not fabricate a list, accept an arbitrary AOI ID, derive a boundary from a road name, or manufacture a chat context. `analysisReady` remains false even for metadata marked `verified_current`.

The dashboard, map, metrics and sample work packages remain labeled design previews. Selection metadata is not copied into those sample records. Domain storage, GIS, routing, generation, RAG and MCP implementations are unchanged.

Before live integration, agree on these existing model/service gaps:

1. How approved AOI IDs, bounds, geometry and their dataset/version association are delivered.
2. Whether `dataset_version` is globally namespaced. Dataset metadata identifies a pair of `dataset_id` and `version`, while current analysis requests carry `dataset_version` without `dataset_id`. Distinct datasets can expose the same version label. Do not assume a binding that the service has not defined.
3. Readiness rules for historical/provisional/unlocated records and their allowed analysis cohorts.

These are coordination points for a reviewed shared change, not new frontend-defined HTTP endpoints. Once agreed, regenerate the frontend schema/type copies and connect an approved context through the existing assistant prop.

## Checks

Run `npm run check` from `frontend`. On 14 December 2026, schema synchronization, **63 frontend tests** and the production build passed; the baseline **26 Python tests** and project integrity check also passed without backend changes.

Browser checks covered the actual dataset endpoint returning HTTP 501, retry/disabled selections, Arabic/English copy, selection/version behavior using intercepted test-only metadata, unknown versus zero counts, stale conversation clearing, the approved-AOI gate, and a 390px mobile view without horizontal overflow or browser errors. Test catalogue IDs are not included in the production JavaScript. No factual GIS result or current condition was synthesized by these checks.
