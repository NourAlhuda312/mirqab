# Map context and explained priority

The public map sends its selected report, exact street name, category, visible
layers and optional map extent to the assistant. Research dataset selection stays
in project administration. No public report approval operation was added.

## Try it

1. Open the map and select a report. Mouse selection or Enter on a focused marker
   works. Choose **Ask Mirqab about this report**.
2. Pick the status or priority suggestion, or type your own question. The first
   line describes the server-resolved observation. A pending report is explicitly
   unapproved and has no repair score. A simulation has an explicit simulation
   label and is never described as a current verified condition.
3. For a simulation, ask why it has that priority. The answer shows its rank among
   the filtered eligible records, score, factor values, weights, contributions,
   main contributing factor and comparison with the leading/next record.
4. Close chat. Filter by street and problem type. Zoom/pan, then choose **Use
   visible map area** to freeze a rectangular extent. This is an extent selection,
   not a drawn polygon or a named administrative boundary. Answers keep using this
   extent until it is replaced or cleared; panning alone does not change it.
5. Ask about these results. Changing filters that hide a selected report clears
   that report context. **Clear filters and selection** restores the project scope.
6. Submit a public report and reload: it stays pending in database storage. Select
   it and ask whether it is approved; the assistant must not produce a repair rank.

Arabic/English interface modes, Cairo/Montserrat and the existing visual design
are preserved. Source references and provenance remain available in expandable
sections, with duplicate warnings removed. Original source and user text are
preserved rather than silently translated.

## Contract and implementation

- `ChatInput.map_context` is optional and additive. Its required flags identify
  the visible simulation/pending layers; optional fields are `report_id`, `street`,
  `category`, and `bounds` in **west, south, east, north** order. Workspace
  observations now optionally include the source asset street name.
- Existing request fields and endpoints are unchanged. OpenAPI, MCP declarations
  and frontend schemas/types are regenerated together. The five MCP tool names
  are unchanged.
- Context answers use the read-only `ai_engine/map_chat.py` resolver in the API
  process and the same ranking function as the GIS service. They do not ask an
  LLM to invent facts or select a broader scope. The trace calls this
  `map_report_context`; it is not a new MCP tool or an approval action.
- The resolver re-reads report status, source, geometry and factors from the DB,
  validates AOI membership and applies all filters before selecting/ranking.
  A forged or filtered-out report ID is rejected. Bounds must be finite,
  correctly ordered longitude/latitude values. The current public combination is
  the simulation project with its registered field-notes reporting channel;
  historical and other dataset contexts cannot use this resolver.
- Weights are condition need 50%, exposure 25%, access impact 25%. Factors range
  from 0 to 1; larger values increase priority. Display is scaled to 100. Factors
  and access assumptions are generated, not measured. Missing weighted factors
  exclude a record. Equal scores use asset ID as the stable tie breaker.
- Pending reports are counted/described separately, never ranked or promoted.
  Their mutation means map-context answers bypass the old answer cache. Other
  evidence/chat modes retain their existing versioned cache.
- Street filtering matches supplied names exactly, including user-submitted
  names for pending reports. Most demo ways are unnamed in OSM; no names or
  neighbourhood membership are invented. The dropdown only lists names attached
  to mapped reports. No fuzzy geocoding or street-name extraction from chat yet.
- Free text currently supports grounded status, counts, priority and review
  guidance. This is a deterministic contextual assistant, not unrestricted
  conversational reasoning. Groq generation is not used for contextual answers.

## Review gap

Pending reports are visible on the map and Issues page. There is no current
approval UI, reviewer authentication, approval API or review decision audit log.
Project administration and chat say this explicitly. The next review workflow
needs a reviewer to check location/evidence and duplicates, record assessment
factors and decision reasons, then approve, reject or request clarification.
An actual reviewer and decision time must be recorded; saving a report must never
stand in for inspection. Repair ranking requires reviewed complete factors.

This delivery adds no multi-stop routing, verified-current survey, fabricated
coordinates, or changes to the historical chainage/direction records.

## Validation, 2026-12-16

177 frontend tests, 119 normal Python tests (2 opt-in database tests skipped)
and 23 real HTTP/database integration checks passed. Shared schema generation,
production build and project integrity checks passed. A real browser checked
selected-report context, priority explanation, exact street/category/extent
filters, pending status, Arabic mobile layout and absence of page errors.
API responses were not mocked; community raster tiles were blocked in automation.
Integration fixtures clean up their own `TEST_COMPLETION_` records. User reports
are retained. Live Groq, Docker and independent QGIS limits remain unchanged.
