# Current implementation status

Branch update for review: see the [archive audit](DATA_AUDIT.md) and [opt-in services and verification record](SERVICES.md). The table below describes the original scaffold and default HTTP application. The adapter and migrations are separate from that default.

| Component | Available now | Pending |
|---|---|---|
| Interface | Interactive concept landing page, full Arabic/English interface modes, persistent language selection, Cairo/Montserrat fonts, responsive navigation, labeled previews, validated API client, explicit dataset/version metadata states and separate gated service-map viewer; three-stop observation draft/review form | Approved dataset/AOI binding, real service data, basemap provider and full accessibility review |
| Observation form | Localized guided entry, source/date/coordinate validation, source-preserving payloads and matching pending-review receipt display | Dataset/source service, real persistence, unreviewed field-evidence class and uncertain-receipt reconciliation |
| Chat panel | Localized dialog, validated/scoped requests, cancellation/error states, per-answer evidence classes/source dates/warnings, optional provenance/record/trace details, safe links and dataset-version guard | Approved dataset/AOI context, actual grounded answers and persistent conversations; see frontend/CHAT_EVIDENCE.md |
| API | Explicit service injection through an isolated app factory/FastAPI dependency, request and response validation, safe errors and cooperative deadline; default domain operations remain 501 | Real service composition, lifecycle/error adapter coordination and domain execution; see backend/HTTP_INTEGRATION.md |
| MCP | Stdio SDK startup, five advertised tools, explicit errors | Tool execution against implemented shared services |
| Database | Docker recipe, extension initialization and review-only 14-table design | Runtime verification, reviewed migrations and real data ingestion |
| GIS / routing | Source manifest, method/validation requirements, typed interfaces | Acquisition, CRS/crosswalk validation, accepted AOI, spatial analysis and graph |
| RAG / generation / cache | Data model and module boundaries | Document ingestion, embeddings, pgvector retrieval, Groq orchestration and persistent answer reuse |

The preview map is schematic and not georeferenced. Preview maintenance scores, statuses, routes and exports are session-only illustrative content. The live analysis service does not calculate them. Source research stays historical unless a new dated review supplies current evidence.

The backend service boundary is `backend/app/services.py`: `execute(operation, arguments)` returns the corresponding structured output. Domain services must be shared by API and MCP rather than duplicated. The canonical request/response definitions live under `backend/app/schema/`; generated OpenAPI/tool declarations must stay synchronized.

Verification results are in CHECKS.md. A local first-upload guide and individual implementation prompts are supplied separately from the project.
