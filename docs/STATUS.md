# Current project status

The completion branch implements the connected local course-project scenario.
See [the runbook](PROJECT_RUNBOOK.md) for operation, data, reproduction and limits.

| Component | Current behavior |
|---|---|
| Interface | Arabic/English, RTL, original design, interactive landing and connected dataset/version/area selection |
| Data | Real OSM extract, 146 historical source rows, separately labelled simulation, field-note channel with review decisions |
| Observations | Point/section/unknown chainage, native text/XY preservation, source and version guards, pending storage and matching retry receipts |
| GIS | Scoped map/nearby queries, source reports, 130 historical assessments retained without invented locations |
| Priorities | Explicit cohort and weights; source evidence; simulator factors are generated |
| Routes | Selected approved-report tours on a separate provisional OSM graph; exact shortest order or priority order, fixed start/optional return; simulation route explorer retained |
| RAG | Local pinned multilingual model, 384-dimensional pgvector retrieval, cited source-row corpus; explicit lexical fallback mode |
| Assistant | Read-only MCP tools, grounded status/score cards, weighted bars and contextual follow-up buttons; full explanation/evidence/provenance remain available |
| Report review | Authenticated local reviewer; original/corrected location, evidence references, nearby duplicates, factors, final approval/rejection and audit time |
| Groq | Scoped grounded explanation planner implemented; SDK transport/fallback tests pass; live scoped provider calls verified with local credentials |
| Packaging | Docker recipes and explicit migrations available; Docker execution unavailable on this machine |
| Field/QGIS | No current field survey; reference extent is automatically derived; independent QGIS acceptance pending |

The original scaffold and first-batch review documents record earlier states.
They do not describe the completion branch's current feature availability.
No changes have been merged into `main` or either contributor's feature branch.

See [report review](REVIEW_WORKFLOW.md) and [Groq setup and remaining generation work](GROQ_SETUP.md).

[Live Groq verification](GROQ_LIVE_CHECK.md) records the actual priority/follow-up check.

See [maintenance tours](MAINTENANCE_TOURS.md) and [visual assistant answers](ASSISTANT_PRESENTATION.md) for current behavior and limits.
