# Mirqab | مرقاب

## العرض التفاعلي وفيديو الديمو

| [Behind the Pin · العرض التفاعلي](https://mirqab1.netlify.app/) | [▶ شاهد الديمو بالعربية · 02:12](https://htmlpreview.github.io/?https://raw.githubusercontent.com/NourAlhuda312/mirqab/main/docs/media/watch.html) |
| :---: | :---: |
| [![افتح عرض مرقاب التفاعلي](docs/media/mirqab-presentation.jpg)](https://mirqab1.netlify.app/) | [![شاهد رحلة البلاغ من الرصيف إلى جولة الصيانة](docs/media/mirqab-demo.jpg)](https://htmlpreview.github.io/?https://raw.githubusercontent.com/NourAlhuda312/mirqab/main/docs/media/watch.html) |

الفيديو يوضّح كيف تراجع البلدية بلاغًا، وكيف يشرح مرقاب الأولوية ويقارن مسارين على شبكة طرق نابلس ببيانات تجريبية. [تنزيل الفيديو مباشرة من GitHub ‏(MP4، 22 MB)](https://github.com/NourAlhuda312/mirqab/raw/refs/heads/main/docs/media/Mirqab-Demo-AR.mp4)

آخر تحديثات مرقاب والعرض من شغل **بدري** ([badrikh](https://github.com/badrikh)) و**نور الهدى** ([NourAlhuda312](https://github.com/NourAlhuda312)) بالتعاون.

**Windows 10/11 x64** · Download ZIP → Extract all → double-click **Start-Mirqab.cmd**. Wait for [the local map](http://127.0.0.1:5197/). Keep the console open. No system Python, Node, PostgreSQL, API key or Docker setup required for this option.

**على ويندوز** · فك الضغط كاملًا وشغّل **Start-Mirqab.cmd**. للبلدية شغّل **Copy-Reviewer-Key.cmd** والصق المفتاح في شاشة الدخول. التشغيل الأول يحتاج إنترنت ومساحة متاحة بحدود 3 غيغابايت أو أكثر. البيانات محفوظة على جهازك داخل مجلد خاص لا ترفعه.

**Linux / macOS / Docker** · `docker compose up --build -d` then open [the same address](http://127.0.0.1:5197/). Read [the setup, verification and troubleshooting guide](docs/DOWNLOAD.md) for the review key, ports and restart instructions.

This local course demo includes the React UI, FastAPI, PostGIS, pgRouting, local MCP tools, lexical retrieval, the campus street extract, historical data, 18 simulated observations and eight synthetic examples (six test approvals including three tour stops, two pending). It does not contain a new field survey. [Sources and limitations](data/demo/README.md).

If port 5197 is already in use on Windows, this copy tries [5207](http://127.0.0.1:5207/). Use the address printed in the window. [Arabic rehearsal guide](docs/DOCTOR_DEMO_AR.md).

## Development and earlier research environment

The following paths refer only to the original development machine. They are not required to run the GitHub download.

Road and sidewalk maintenance course project for the An-Najah old/new campus
area in Nablus. React/Vite, React Leaflet, FastAPI, PostgreSQL/PostGIS, pgRouting,
pgvector, custom RAG, Python MCP SDK, optional Groq and Docker Compose.

The connected application includes source/version/area selection, maps,
observation submission, nearby search, maintenance priorities, route exploration,
historical reports/CSV exports and a cited assistant with persistent caching.
Arabic and English are separate modes with RTL, Cairo and Montserrat. The map opens first. The appearance switch stores the chosen theme locally.

**The demonstration uses real OSM geometry and historical research with a
separate, visibly labelled simulator. No current field survey was collected.**
Start in Citizen mode. Type a street or a landmark and describe the issue if
GPS is unavailable. A location-free report waits in the restricted queue
until an officer validates a point inside the project boundary. Never guess a point.

Select Municipality from the role menu and sign in with the local reviewer
key (see docs/REVIEW_WORKFLOW.md). The browser keeps the key in memory only.
The bell polls the latest 100 records every 20 seconds. Read status lasts
for this session. The dashboard separates demo submissions. Choose Maintenance
Plans and use the A/B/C shortcut when the three prepared demo reports exist.

Review guidance reflects the form at the moment you ask. It never approves reports.
Chat history is session-only by default. Optional storage retains up to 25 conversations,
each with the last 16 messages, on that browser profile. Do not enable this option on
a shared device. Switch it off to erase the stored copy. Repeated questions are
suggested in matching contexts. This does not train a language model.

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
reports with coordinates appear as pending review and persist after refresh. Research data choices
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
