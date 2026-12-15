# Current implementation status

Branch update for review: see the [archive audit](DATA_AUDIT.md) and [opt-in services and verification record](SERVICES.md). The table below describes the original scaffold and default HTTP application. The adapter and migrations are separate from that default.

| Component | Available now | Pending |
|---|---|---|
| Interface | Interactive concept landing page, full Arabic/English interface modes, persistent language selection, Cairo/Montserrat fonts, responsive navigation, clearly labeled preview records and local inspection/filter/plan previews | Real dataset state, full accessibility review and production map integration |
| Chat panel | Localized open/close and system copy, selected-language request to /v1/chat/query, loading, timeout/error state, source links, scroll locking and focus restoration | Grounded answers, selected dataset/AOI integration and persistent conversations |
| API | Process liveness, request validation, explicit 501 for domain operations | Observation storage, metadata, GIS, routing and chat service adapters |
| MCP | Stdio SDK startup, five advertised tools, explicit errors | Tool execution against implemented shared services |
| Database | Docker recipe, extension initialization and review-only 14-table design | Runtime verification, reviewed migrations and real data ingestion |
| GIS / routing | Source manifest, method/validation requirements, typed interfaces | Acquisition, CRS/crosswalk validation, accepted AOI, spatial analysis and graph |
| RAG / generation / cache | Data model and module boundaries | Document ingestion, embeddings, pgvector retrieval, Groq orchestration and persistent answer reuse |

The preview map is schematic and not georeferenced. Preview maintenance scores, statuses, routes and exports are session-only illustrative content. The live analysis service does not calculate them. Source research stays historical unless a new dated review supplies current evidence.

The backend service boundary is `backend/app/services.py`: `execute(operation, arguments)` returns the corresponding structured output. Domain services must be shared by API and MCP rather than duplicated. The canonical request/response definitions live under `backend/app/schema/`; generated OpenAPI/tool declarations must stay synchronized.

Verification results are in CHECKS.md. A local first-upload guide and individual implementation prompts are supplied separately from the project.
