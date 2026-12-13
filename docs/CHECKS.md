# Verification

- Python API/model/MCP suite: **26 tests passed**. Includes real stdio MCP startup/discovery and explicit unimplemented errors.
- Windows PowerShell 5.1 setup passed with the corrected interpreter lookup, a working Python 3.12 environment and a clear no-write failure for a missing explicitly supplied interpreter. Installed dependencies pass pip check.
- API schema generation and equality checks passed after relocating request/response definitions into backend/app/schema.
- TypeScript + Vite production build passed with the bilingual interface, self-hosted fonts, interactive landing page and chat panel. The installed frontend dependency audit reported no known vulnerabilities at verification time.
- Browser checks at 1512px desktop and 390px mobile: no page errors or horizontal overflow; assistant opens from the floating button and mobile navigation; Arabic request payload is correct; explicit HTTP 501 state displays; Escape closes and focus returns; chat stays inside the mobile viewport.
- The updated chat was checked against the actual local FastAPI server: the selected English/Arabic request language is sent, and HTTP 501 produces the localized unavailable state. No LLM answer, RAG result or factual GIS output was fabricated for testing.
- Every navigation screen, issue details, filters and style guide were reviewed in both languages. Cairo/RTL and Montserrat/LTR were confirmed; translated filters retain machine values, Arabic search works and language choice persists after reload. Hex color codes and record IDs remain identifiers.
- Landing-page checks passed for selectable stages, keyboard tabs, independent layer controls, the reveal slider and workspace entry. Both language modes fit desktop and 390px mobile without page-level horizontal overflow.
- User questions, notes and original citations retain their original content when the interface language changes.
- Editable diagram IDs/connectors and the 14-table SQL design parse successfully. Compose structure is checked statically; design DDL is not auto-mounted.
- Docker/database runtime, extension installation, real data acquisition, production GIS/routing/RAG/Groq/cache features and QGIS validation remain unimplemented or unverified. One upstream Starlette/AnyIO deprecation warning did not fail tests.

Date: 12 December 2026 (Asia/Jerusalem). These checks describe the interface/application shell and do not establish current campus conditions or spatial accuracy.


Windows environment repair reverified on 13 December 2026: independent CPython 3.12.16 base at D:\Mirqab\Python312; a new local .venv312; pip dependency consistency; 26 passing tests including preflight/no-write and backup/recreate behavior; actual Uvicorn startup, liveness and explicit chat 501. The previous environment was preserved in an ignored .venv312.backup-* directory. UI checks above remain from 12 December 2026. The local base interpreter is not packaged or tracked.
