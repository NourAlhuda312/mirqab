# Mirqab | مرقاب

Road and sidewalk maintenance course project for the An-Najah old/new campus
area in Nablus. React/Vite, React Leaflet, FastAPI, PostgreSQL/PostGIS, pgRouting,
pgvector, custom RAG, Python MCP SDK, optional Groq and Docker Compose.

The connected application includes source/version/area selection, maps,
observation submission, nearby search, maintenance priorities, route exploration,
historical reports/CSV exports and a cited assistant with persistent caching.
Arabic and English are separate modes with RTL, Cairo and Montserrat. The
existing interactive landing page and forest/cream design are retained.

**The demonstration uses real OSM geometry and historical research with a
separate, visibly labelled simulator. No current field survey was collected.**
The original design preview remains available before a service scope is selected.

See the [project runbook](docs/PROJECT_RUNBOOK.md) for the prepared local instance,
complete test scenario, source hashes, simulation assumptions, reproduction,
Groq activation and remaining verification limits.

## Start the prepared instance

From `C:\Users\user\.codex\worktrees\mirqab-completion\mirqab`:

```powershell
.\.venv312\Scripts\python -m scripts.run_project --runtime D:\temp-flutter\mirqab-completion-runtime-20261215
```

Another terminal:

```powershell
cd frontend
$env:VITE_API_BASE_URL="http://127.0.0.1:8036"
npm run dev -- --port 5196 --strictPort
```

Open [the workspace](http://127.0.0.1:5196): the project map opens automatically.
Use **Report a problem** for location, problem type, review and sending. Saved
reports appear as pending review and persist after refresh. Research data choices
and advanced source entry are under **Project administration**. See the
[map-first user flow](docs/USER_FLOW.md).

For a new checkout, use Python **3.12** and Node **22.12+**, run
`scripts/setup_windows.ps1`, then `npm ci` in frontend. Windows activation is
optional: call `.venv312\Scripts\python` directly. The independent Python base
on the prepared computer is `D:\Mirqab\Python312\python.exe`. See the runbook
before provisioning a new private DB and source snapshot.

## Service entry points

- Prepared demo: `python -m scripts.run_project --runtime <private-runtime>`.
- Configured deployment: `uvicorn backend.app.runtime:create_runtime_app --factory`;
  supply a restricted server-side `MIRQAB_DSN` and provider/corpus settings.
- Legacy shell: `backend.app.main:app` deliberately stays unconfigured (501).
- MCP: `python -m mcp_server.server`, with a server-side application DSN.
- Readiness: `/readyz`; API documentation: `/docs`.

Groq is optional at startup. The prepared assistant uses labelled local MCP tools;
live Groq requires a private key and an available model. Vector retrieval works
locally with the pinned multilingual embedding model. Exact-text fallback is a
separate explicit mode.

## Validation and review

```powershell
python -m scripts.check_project
python -m pytest
```

Run `npm run check` in frontend. The opt-in real-service integration command is
in the runbook. The new workspace contract is shared by the API/generated client;
the five read-only MCP tools keep their names. Schema extensions and migration
004 are explicit completion changes, applied only to the new private demo DB.

Editable [architecture, sequence, workflow and ERD](docs/diagrams/Mirqab.drawio)
and their [preview gallery](docs/diagrams/index.html) are included. Earlier design
and first-batch review documents remain as historical records; the runbook and
current status describe the completion branch.

Keep credentials, raw research, model weights, environments and DB files outside
Git. Historical observations retain dates, direction, native XY and chainage;
unknown locations are not fabricated. OSM is © OpenStreetMap contributors under
[ODbL](https://www.openstreetmap.org/copyright); tile usage follows the
[provider policy](https://operations.osmfoundation.org/policies/tiles/).
GeoMOLG is restricted. No public software license has been selected.

## Report review

Open **Report review** for authenticated local approval/rejection, evidence and
duplicate checks, priority factors and reviewer/date history. Approved reports
are distinct from simulation and field verification. See
[review setup and workflow](docs/REVIEW_WORKFLOW.md) and
[Groq configuration and remaining generation work](docs/GROQ_SETUP.md).

Approved-report multi-stop planning is available on the public map. See
[maintenance tours](docs/MAINTENANCE_TOURS.md) for priority/shortest-distance modes
and graph limits, and [visual assistant answers](docs/ASSISTANT_PRESENTATION.md)
for compact status/score cards and contextual follow-up questions.
