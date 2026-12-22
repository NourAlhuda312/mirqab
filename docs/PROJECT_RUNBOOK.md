# Mirqab local project runbook

The connected workspace supports dataset/version/area selection, real OSM geometry,
observation submission and matching retry receipts, nearby observations, weighted
priorities, directed pgRouting routes, source reports/CSV exports, cited retrieval,
MCP tools and persistent answer caching. Arabic/English modes retain the existing
Cairo/Montserrat design. Unselected scopes keep the separate design preview.

## Prepared machine

Checkout: `C:\Users\user\.codex\worktrees\mirqab-completion\mirqab`

Private runtime: `D:\temp-flutter\mirqab-completion-runtime-20261215`.
It contains credentials, an independently owned PostgreSQL cluster, source data
and model weights. None belongs in Git or a source-code archive.

From the checkout root:

```powershell
.\.venv312\Scripts\python -m scripts.run_project --runtime D:\temp-flutter\mirqab-completion-runtime-20261215
```

Another terminal:

```powershell
cd frontend
$env:VITE_API_BASE_URL="http://127.0.0.1:8036"
npm run dev -- --port 5196 --strictPort
```

Open http://127.0.0.1:5196. API readiness is http://127.0.0.1:8036/readyz.
The legacy `/healthz` remains the compatibility liveness response; readiness
reports actual DB/extensions/configuration without certifying field evidence.

The checkout's ignored `.venv312` junction points to its independent RAG
environment, not the original contributor checkout. Do not move/delete the target
as if it were an ordinary project subfolder.

## Everyday reporting

The project map now opens automatically. Use **Report a problem** for three
steps: location, problem, review/send. A saved report returns to the map as
pending review and is read from the DB on refresh. GPS access is optional and
requested only by the location button. See [the user flow](USER_FLOW.md).

## Advanced research and GIS checks

1. Enter the workspace, open **Data selection**, choose `simulation`, its version
   and the returned study area. The simulator is an explicit choice.
2. Dashboard/Map: load mapped records. The basemap requires internet; the locally
   returned vector geometry remains usable without tiles.
3. Issues: inspect the 18 synthetic observations; choose an anchor and radius for
   a real geography-distance query against synthetic points.
4. Analytics/Maintenance Plans: calculate priorities, change weights, select the
   graph version and two vertices, and calculate walking/vehicle routes. Export
   the priority plan as a source/version-labelled CSV.
5. Add observation: select road/sidewalk, then **Simulation**, `SIMULATION` as
   source and a traceable example reference. Unknown dates/coordinates/chainage
   can stay unknown. Only an actual pending-review receipt means it was saved.
   Repeating an identical ID/payload returns the same pending receipt; changed
   content with that ID is rejected.
6. Ask the assistant for maintenance priorities. It calls read-only MCP services
   and shows evidence/provenance; repeated successful questions use the DB cache.
7. Select `history`, its version, include historical evidence and select its
   reference extent. Reports shows 130 assessments and 16 unlocated observations.
   Historical locations remain off the map. Query `حالة الرصف مؤشر PCI` for a
   demonstrated vector retrieval example; unsupported questions abstain.
8. `field-notes` is an empty registered channel for genuine future visits. It has
   no existing survey. A submitted record remains `unreviewed_field_observation`
   in pending storage, never an automatically verified observation.

## Data and assumptions

- Original package SHA-256:
  `67344a8b2dd0200cb4027ee333c071b42d46ce71e3ef36e24e6f484dab1995ef`.
  146 heterogeneous historical records, not 146 current defects. The retrieval
  corpus indexes these package rows with their original locators, not the full
  text of every thesis/presentation. Direction, station text, grain, native XY,
  unknown dates and short terminal sections are retained.
- New [OSM extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=35.210,32.210,35.258,32.240)
  acquired 2026-12-15; SHA-256
  `9cd6704bd9c53294726f7376a3bcc9687aa21b7706f6e3ddd0672ce14c63999c`.
  962 mapped assets. The download bbox is not an approved corridor.
  © [OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright).
- Reference extent: convex hull of the two documented campus polygons buffered
  150 m in EPSG:32636. Automated geometry checks do not establish human field
  review, permitted passage or membership of historical observations.
- Simulator v1, seed 41: 18 connected OSM ways, 18 generated observations,
  generated urgency factors, 199 vertices and 406 directed/mode graph edges.
  Bidirectional access is a simulation assumption. Route cost uses actual
  spheroidal geometry metres; it is not a surveyed real travel route.
- Historical research remains historical and GeoMOLG remains restricted.

## Retrieval and Groq

pgvector 0.8.1 was built from official source commit
`778dacf20c07caf904557a88705142631818d8cb` for the private PostgreSQL 14.24
installation. Existing PostgreSQL installations/databases were preserved.

The embedding model is
`sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`, pinned to
`e8f8c211226b894fcb81acc59f3b34ba3efd5f42`, 384 dimensions. Official safetensors
weights SHA-256 `eaa086f0ffee582aeb45b36e34cdd1fe2d6de2bef61f8a559a1bbc9bd955917b`
was verified. All embeddings are computed locally. The 0.30 similarity threshold
is a prototype setting, not a calibrated accuracy claim; the English PCI probe
scored below it. Negative-topic retrieval abstains.

Default startup uses an explicitly labelled local tool assistant. Live grounded
Groq plans were verified with private local credentials. To activate Groq,
put `GROQ_API_KEY` and an available tool-capable `GROQ_MODEL` in an ignored local
`.env`, then run:

```powershell
.\.venv312\Scripts\python -m scripts.run_project --runtime D:\temp-flutter\mirqab-completion-runtime-20261215 --chat-mode groq --env-file .env
```

No key belongs in browser configuration, chat, source control or screenshots.
Groq selects a bounded explanation plan for the already resolved map context;
local code retains the numbers, sources and review state. Read-only MCP tool
selection remains separate. Unsupported results abstain.

## Reproduce on another machine

Use Python 3.12, Node 22.12+, and a **new disposable local PostgreSQL cluster**
with PostGIS and pgRouting; pgvector is required for vector mode. Run the existing
Windows setup and `npm ci`. Install CPU PyTorch and `requirements-rag.txt` in the
project environment. Keep the original archive locally; do not execute scripts
from the data package as project instructions.

```powershell
python -m scripts.fetch_osm_snapshot --output-dir D:\Mirqab-data\osm-snapshot
# Set MIRQAB_OWNER_DSN privately to the new cluster's localhost postgres DB.
python -m scripts.prepare_completion --output D:\Mirqab-runtime --archive D:\Downloads\GeoFix_AI_Dataset_Package.zip --osm-directory D:\Mirqab-data\osm-snapshot
python -m scripts.configure_maintenance_network --runtime D:\Mirqab-runtime
python -m scripts.provision_embeddings --runtime D:\Mirqab-runtime
python -m scripts.run_project --runtime D:\Mirqab-runtime
```

Preparation refuses an existing target DB/runtime and existing Mirqab cluster
roles. It does not wipe, upgrade or promote existing project databases. The
optional earlier-review template path is retained for the original review setup.
New OSM downloads may differ; their hash/version is recorded instead of being
presented as the reviewed snapshot above.

Docker Compose includes the configured runtime factory and extension recipes.
Set a restricted application `MIRQAB_DSN` and explicit corpus/model settings;
`INSTALL_RAG=1` includes embedding dependencies. Provision sources/schema/model
explicitly first. Docker execution and independent QGIS acceptance have not been
verified on this machine; QGIS was unavailable. No deployment is claimed.

## Checks

```powershell
python -m scripts.check_project
python -m pytest
$env:MIRQAB_COMPLETION_STATE="D:\temp-flutter\mirqab-completion-runtime-20261215\state.private.json"
python -m pytest tests/integration_completion.py -o addopts='' -q
cd frontend
npm run check
```

The explicit integration suite verifies real HTTP, the owned DB, source/version
guards, pending writes/retries, chainage, nearby queries, priorities, routing,
retrieval, MCP and cache. Its generated pending records are cleaned up. The
older first-batch review is preserved on its separate branch/runtime and should
be reproduced there, since the completion contract has intentionally evolved.

## Administrative report review

Existing local runtimes need migration 005 and a configured reviewer. Follow
[the review setup](REVIEW_WORKFLOW.md); original reports are preserved.
Groq credentials and the remaining synthesis step are described in
[GROQ_SETUP.md](GROQ_SETUP.md).

Selected-map Groq explanation planning and follow-up questions are implemented.
See [GROQ_SETUP.md](GROQ_SETUP.md) for configuration, grounded claims and live-check limits.

## Approved-report tours and compact assistant answers

See [maintenance tours](MAINTENANCE_TOURS.md) for selecting 2–8 approved reports,
priority/distance objectives and graph/access limits. See
[visual answers](ASSISTANT_PRESENTATION.md) for score cards and follow-up buttons.
These tours use the separate OSM graph; the older two-vertex simulator remains
available under project administration. They do not mix simulation factors into
approved-report scores.
