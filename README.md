# Mirqab | مرقاب

Road and sidewalk maintenance workspace for the An-Najah old/new campus corridor in Nablus.

The interface opens with an interactive concept landing page and includes a dashboard, a schematic map, issue inspection, design previews and a chat panel. Arabic and English are separate interface modes with persistent language selection, RTL support, Cairo for Arabic and Montserrat for English. **Preview records and scores are illustrative, not verified campus observations.** The chat panel uses a validated API client; questions require an approved dataset/AOI selection. Until selection and the analysis service are implemented, it displays an explicit readiness state. See [frontend API client and checks](frontend/API_CLIENT.md).

## Stack

React, Vite, TypeScript, Tailwind CSS and React Leaflet; Python 3.12 and FastAPI; PostgreSQL with PostGIS, pgvector and pgRouting; Groq generation, custom RAG and the official Python MCP SDK; Docker Compose.

## Local development

Use Python **3.12** and Node **22.12+**. On Windows, with Python 3.12 installed:

```powershell
.\scripts\setup_windows.ps1
.\.venv312\Scripts\python -m pytest
.\.venv312\Scripts\python -m uvicorn backend.app.main:app --reload
```

The setup script requires an independent Python 3.12 base installation. It reuses a healthy .venv312, searches the launcher/common installation paths, and rejects application-managed runtimes that can disappear after updates. It never chains the earlier sibling project's virtual environment or substitutes Python 3.14. For a specific installation, pass `-PythonExe "C:\path\to\Python312\python.exe"`.

If startup reports `No Python at ...`, close the old terminal and recreate the environment from an independent installation:

```powershell
.\scripts\setup_windows.ps1 -Repair -PythonExe "C:\path\to\Python312\python.exe"
```

Replace the path with the independent interpreter on your computer. Repair validates it before moving the old environment into an ignored `.venv312.backup-*` folder inside the project. The old files remain available; no global execution-policy change is needed to run Python directly. On the current development computer the independent base is `D:\Mirqab\Python312\python.exe`. This installation is local and is not part of the repository or release archive.

Activation is optional: use `.\.venv312\Scripts\python` directly. If PowerShell blocks the setup script, permit only that setup process with `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup_windows.ps1`; this does not change the machine or user policy. Dependencies are installed as prebuilt wheels without a download cache.

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Frontend: [localhost:5173](http://localhost:5173). API docs: [localhost:8000/docs](http://localhost:8000/docs). Liveness: [localhost:8000/healthz](http://localhost:8000/healthz). A healthy process does not imply data or analysis readiness. No Groq key is needed for the interface and explicit-error API shell. Browser configuration uses `VITE_API_BASE_URL`; credentials remain server-side.

See [interface behavior and the UI checklist](docs/UI.md) for language, landing-page and assistant details.

## Checks

```powershell
.\.venv312\Scripts\python -m scripts.check_project
.\.venv312\Scripts\python -m pytest
```

Run `npm run build` from frontend. Generate API declarations with `python -m scripts.generate_api` after changing `backend/app/schema/definitions.json` or `operations.json`. API and MCP validate against the same models. A domain operation that is not implemented returns HTTP 501 / NOT_IMPLEMENTED; it does not fabricate results.

## Project structure

```text
frontend/        Workspace UI and chat panel
backend/         FastAPI, shared request/response models and service interface
shared/          Model loading and validation
gis/             GIS services to implement
routing/         Directed-network and pgRouting services to implement
rag/             Source retrieval and embeddings to implement
ai_engine/       Generation and orchestration services to implement
mcp_server/      Official SDK stdio shell; tools currently return explicit errors
database/        Extension initialization and review-only schema design
data/            Source manifest and local-only data folders
qgis/            Independent validation instructions
tests/           API, validation and MCP boundary checks
docs/            Current status, data notes, GIS checks and editable diagrams
```

## Data and spatial validation

Read [data notes](docs/DATA.md) and [GIS validation](docs/GIS.md). Preserve source dates, native coordinates, station/chainage and direction. Historical records are not current defects. GeoMOLG is restricted. No real road network, final AOI or current survey is bundled. Do not replace the schematic preview with invented coordinates.

Open [the four editable diagrams](docs/diagrams/Mirqab.drawio) in [diagrams.net](https://app.diagrams.net/), or use the [offline preview gallery](docs/diagrams/index.html).

## Docker

Copy .env.example to .env and set a local database password. Then run `docker compose config --quiet` and `docker compose up --build`. The database enables PostGIS, pgvector and pgRouting only. `database/design/001_schema.sql` is a review candidate and is not automatically applied. Docker runtime verification is still pending; these are development services bound to localhost.

## Working together

Use a branch per task and review changes through pull requests. Shared API models, database changes and spatial assumptions need joint review. Record the actual implementer, reviewer and verification evidence for each GIS change. Do not commit .env, environments, node_modules, raw restricted data, field photos with identifying information or local planning notes.

See [current status](docs/STATUS.md). No public code license has been selected; original datasets and research documents retain their source terms.
