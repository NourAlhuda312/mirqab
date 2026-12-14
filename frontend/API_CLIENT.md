# API client and request states

This frontend increment adds a typed, validated API boundary without changing the backend schemas or implementing domain services. The landing page, dashboard and initial assistant layout retain their existing design. Preview records and their filter logic now live in `src/features/preview/model.ts`; their positions are screen percentages, never geographic coordinates.

## Checks

From the frontend directory:

```powershell
npm ci
npm run check
```

`check` verifies generated schema/type copies, runs component/client/hook tests, and builds the application. `npm test` runs the behavioral tests alone. The existing repository CI workflow is unchanged; it currently invokes the frontend build, not this complete check command.

## Canonical models

`npm run api:generate` reads the reviewed `backend/app/schema/definitions.json` and `operations.json` and writes frontend-only copies/types under `src/api/generated/`. `npm run api:check` detects drift without writing. Review shared schema changes before regenerating; do not edit generated copies. Generation/checking requires a complete repository checkout. The running application uses the committed copies and does not read backend files or fetch schemas dynamically.

Runtime validation uses the canonical draft 2020-12 definitions and formats with [Ajv](https://ajv.js.org/json-schema.html). It does not coerce values, insert defaults or remove properties. Type generation preserves JSON Schema's default open-object behavior where the source does not explicitly forbid additional properties. Geographic semantics and source-CRS approval are outside this validation: the current FeatureCollection schema permits generic geometry objects.

## Using the client

`src/api/client.ts` exports `apiClient`, `createApiClient`, the generated operation input/output types, and `ApiError`. Every declared operation is available through `request(operationId, input, options)`. For `list_datasets`, pass `undefined` as input. `VITE_API_BASE_URL` defaults to `http://localhost:8000`; an HTTP(S) base or origin-relative prefix is accepted. Credentials and provider secrets are not stored in the client.

The client validates requests before I/O and validates complete successful/error envelopes before use. Timeouts cover response-body reading. Caller cancellation aborts the request. Error objects expose a stable code, HTTP status when available, and a schema-validated request reference. Provider messages and arbitrary error-page content are not rendered in the interface.

`useApiRequest(scope)` provides shared idle/loading/success/empty/unavailable/error/cancelled/no_path/insufficient_evidence states. Consumers supply a scope derived from their dataset/AOI selection. Replacing, cancelling, changing the scope or unmounting invalidates older work even if the transport ignores abort. An empty map with unlocated records is not classified as an empty successful search; an answer without mapped features remains an answer.

`RequestFeedback` renders localized state messages and request references using the existing visual system. Tests use [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) and [Vitest](https://vitest.dev/guide/) to exercise behavior rather than private component structure.

## Assistant integration and current gate

`ChatAssistant` uses the shared client and hook. It accepts an optional context containing `dataset_version`, `aoi_id` and `include_historical`. The shell does not yet have approved dataset/AOI selection, so submitting a question currently shows a localized selection-required state **without sending `unconfigured` identifiers**. This state is distinct from a backend `DATA_NOT_READY` response. The opening/empty dialog retains its previous design.

When a real context is supplied, the selected interface language is sent with the question. Complete responses can render an answer, citations, warnings and distinct no-path/insufficient-evidence feedback. Literal user/source content is preserved as text; unsafe link schemes are not linked. Pending work can be cancelled and is cancelled on close or context change. Answers from a former context are suppressed and its conversation view is cleared.

## Next integration needs

- Dataset metadata is declared through `GET /v1/datasets`, but domain endpoints currently return 501.
- The shared models do not yet expose an approved AOI list or bounds. A reviewed service/model decision is required before supplying a real assistant context or live-map extent.
- This increment does not implement real Leaflet layers, observation persistence, ranking, routing, RAG, Groq, MCP execution, database changes or a FastAPI service adapter. Those remain separate work.
- Any later HTTP integration should inject the existing `MirqabServices` protocol implementation after agreement on its provider. There are no production fixtures or fallback analytical answers in this increment.

## Verification on 13 December 2026

Baseline: 26 Python tests, project integrity and the existing production build passed. The new frontend suite covers schema validation, 501/422/unavailable responses, malformed answers, offline/timeout/cancel behavior, stale selections, null historical coordinates, translated filters, localized feedback and assistant interactions. A browser client was also exercised against all eight actual scaffold endpoints: each returned the expected schema-valid 501 error. The default shell's unconfigured chat request was blocked before network I/O; native Escape, focus restoration and scroll locking passed. Eight desktop/mobile design states were visually reviewed against the baseline; dashboard layouts were pixel-identical and the existing landing/modal designs were preserved. This is not a verification of factual GIS output or service readiness.


Dataset/version selection and its remaining AOI/model gates are documented in [DATA_SELECTION.md](DATA_SELECTION.md). The shared catalogue revision is now part of the assistant selection scope; metadata refresh requests can explicitly bypass the browser cache.


Chat evidence display was extended on 14 December 2026: returned dataset versions are checked against the request before appending an answer; citation evidence classes/dates, warnings and optional provenance/record/trace details are displayed without altering the dialog shell. Sources and null values are preserved, unsafe/ambiguous links remain unlinked, and missing citations are explicit. Current verification is 169 frontend tests and 78 Python tests; earlier baseline counts above describe the initial client increment. See [CHAT_EVIDENCE.md](CHAT_EVIDENCE.md).
