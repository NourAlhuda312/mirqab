# Completion verification — 16 December 2026

- Normal Python suite: **114 passed, 2 skipped**. The skipped cases require a
  separate empty disposable DB; the owned live-demo suite below covers actual
  service execution. Windows environment repair was also rerun independently:
  **5 passed** after a transient 30-second setup timeout during concurrent model
  installation. No functional assertion was removed or relaxed.
- Explicit real-service suite: **19 passed**, including source/version guards,
  point/section/unknown chainage, exact pending receipts and conflicting retries,
  field-note pending storage, weighted priorities, metre-distance routing,
  nearby queries, vector retrieval/negative-topic abstention, MCP, cache and
  historical chat with citations.
- Frontend: **171 passed**, generated schemas synchronized, production build
  passed. Existing bundle-size and Starlette deprecation advisories remain.
- Real browser: actual HTTP responses (no API mocks), source selection, map,
  priorities, route, cited chat and form submission receipt passed. Arabic at
  390px had no horizontal overflow; no browser page errors. Community basemap
  tiles were blocked during automated checks; normal human viewing uses the
  standard OSM provider with attribution and browser caching.
- Project integrity: schemas/generated declarations, request fixtures, four
  editable diagrams, SQL syntax, Compose structure and source baseline passed.
- Dependency check passed. PostgreSQL 14.24, PostGIS 3.6.1, pgRouting 4.0.0 and
  independently compiled pgvector 0.8.1 ran in the private installation.
- Embeddings: actual local safetensors model, pinned revision, 384 dimensions,
  146 historical package-row chunks. Positive Arabic probe and unrelated-topic
  rejection verified. This is not an accuracy benchmark or full-document corpus.

The legacy first-batch branch/runtime is preserved. Completion changes use their
own DB/checkout; `main` and both contributor feature branches remain unchanged.
No real current field survey or human GIS review is fabricated. Live Groq,
Docker execution and independent QGIS acceptance remain unverified. See
[the runbook](PROJECT_RUNBOOK.md) for exact setup, evidence and limitations.
