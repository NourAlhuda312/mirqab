# First-batch integration review — 15 December 2026

**`list_datasets` is connected to the merged domain implementation and a real imported historical catalogue in an isolated review environment. Search and submission remain disabled on that environment's HTTP profile.** Source-membership and partial-search findings are fixed and covered by explicit database tests. Chainage semantics and the other readiness gates below remain unresolved.

## Reviewed revisions and isolation

- UI/HTTP base: `7389f3f0f81e6a68f9bd5ec338e6c28daede62d8` (`feat/NourAl-Huda-workspace`).
- Domain snapshot: `0989bae178af36cdacc114a309654948ef4cd3f4` (`feat/badri-gis-services`).
- Review branch: `integration/NourAl-Huda-badri-first-batch`, created from the UI/HTTP base. The reviewed domain revision was subsequently merged here in `210ab04`; neither `main` nor either contributor's feature branch was merged or modified.
- The six shared protocol/validation/schema files are identical between the original revisions and remain unchanged. The follow-up changes domain implementation and review tests only; migrations, dependency declarations and frontend design/implementation remain unchanged.
- The original private Git archive is still hash-checked as baseline evidence. After the merge, the opt-in review factory verifies that domain modules come from this checkout, so tests exercise the corrections rather than the frozen original source. The catalogue remains the only HTTP-enabled operation in the prepared review server. This explicit factory is not production service composition.
- A new PostgreSQL cluster was initialized on loopback in a dedicated runtime directory. No existing PostgreSQL service/database was used. Only the pinned `001_core.sql` and `002_review.sql` were applied, unchanged, to this private cluster. This does not approve their application to the project database.

## Actual catalogue result

Source ZIP SHA-256: `67344a8b2dd0200cb4027ee333c071b42d46ce71e3ef36e24e6f484dab1995ef`.

| Item | Observed |
|---|---:|
| Catalogue datasets | 1 (`history`, state `historical`) |
| Staged records | 146 |
| Historical assessments | 130 |
| Historical point observations | 16 |
| Point observations with geometry | 0 |
| Source documents | 3 (`NAJ2021`, `NAJ2024`, `RAB2018`) |
| Assets in the real-source review database | 0 |
| Study areas in that database | 0 |
| Accepted datasets / pending submissions there | 0 / 0 |

The catalogue's `record_count: 146` is a count of heterogeneous source records, **not 146 current defects**. No OSM snapshot was imported or invented on this machine for this increment. No AOI, historical crosswalk, current field evidence or geometry was promoted as reviewed.

The existing Settings screen received HTTP 200 from the actual service/database, with no intercepted/mocked response, and displayed the `history` ID, archive-hash version, 146 records, historical status and three source IDs. Arabic/English and a 390px RTL viewport passed; source/version values stayed unchanged. The AOI selector remained disabled, and asking the assistant produced the existing selection-required state without issuing a chat request.

## Compatibility findings — coordinate before enabling writes/search

### REVIEW-GAP-01 — chainage semantics differ (two reproduced cases)

The current Observation schema and form permit a supplied nonnegative start with unknown end, and allow equal supplied endpoints. The pinned domain `submit` function requires both values together and a strictly increasing pair. Both requests validate against the current schema but return HTTP 422 through the real domain implementation.

Decide the intended point/section semantics together. Align the form, service and any agreed schema rule; do not silently fill an unknown end, alter raw station/direction or change the shared model to make a test pass. Native source X/Y with unknown WGS84 coordinates **was accepted** and retained; that is not a finding.

Reference: [domain submission checks](https://github.com/NourAlhuda312/mirqab/blob/0989bae178af36cdacc114a309654948ef4cd3f4/backend/app/adapter.py).

### REVIEW-GAP-02 — source/dataset membership (fixed on integration branch)

A synthetic source document existed but was not part of the submitted dataset's registered records/assets. `create_observation` nevertheless accepted the payload and committed a pending row because the database checks the dataset and source foreign keys independently. The UI's source choices do not replace server-side integrity validation.

The correction reuses exactly the catalogue's existing source association: the union of staging, asset and observation sources for the selected `dataset_id`. One SQL insert-select checks that association and inserts the pending payload in the same statement; no association means HTTP 422 and no inserted row. Pending submissions cannot register sources. Empty datasets fail closed, and a source registered only in another dataset is rejected. The implementation uses the insert row count, preserving the existing insert-only pending-table privilege.

This does not invent an association registry or modify schema/migrations. A new source for an empty dataset requires an agreed onboarding process. Observation requests carry `dataset_id`, not `dataset_version`; the existing model has one version per dataset ID. The correction cannot detect a client using stale metadata after an administrator replaces that ID's snapshot. Immutable snapshot identifiers/version binding and database-level constraints remain separate coordinated decisions.

Reference: [submission implementation](https://github.com/NourAlhuda312/mirqab/blob/0989bae178af36cdacc114a309654948ef4cd3f4/backend/app/adapter.py), [pending table proposal](https://github.com/NourAlhuda312/mirqab/blob/0989bae178af36cdacc114a309654948ef4cd3f4/database/migrations/002_review.sql).

### REVIEW-GAP-03 — truncated asset search (fixed on integration branch)

With two eligible synthetic assets and `limit: 1`, search returned one feature, `next_cursor: null`, and no partial-result warning. The frontend cannot distinguish this truncated result from an exhausted result. The current request has no cursor field, so this is not a reason to invent pagination or another endpoint.

The correction fetches at most `limit + 1` matches, detects an additional match, and returns only `limit` features and their citations with an explicit partial-result warning. Exactly-full, under-limit and empty results do not get that warning. `next_cursor` stays null because no continuation contract exists. The existing map panel already renders `warnings`; a regression test covers this case with a null cursor. No new endpoint, schema field or design change was introduced.

Reference: [spatial search](https://github.com/NourAlhuda312/mirqab/blob/0989bae178af36cdacc114a309654948ef4cd3f4/gis/services.py).

## Other confirmed boundaries and decisions

- Valid synthetic submissions committed exact raw station/direction/XY values to `pending_observation`, returned `pending_review`, and did not create a verified observation.
- Repeating the same ID currently returns `INVALID_ARGUMENT`/422 and does not add another row. This is duplicate rejection, not a reconciled idempotent receipt. The existing uncertain-receipt UI remains appropriate; agree on retry/receipt lookup before enabling real submissions.
- A missing source reference rolled back with no pending row.
- Search on the unaccepted real snapshot returned `DATA_NOT_READY`, not an empty successful survey. Synthetic reviewed-area search returned schema-valid results in the separate test database.
- There is still no approved AOI/bounds delivery contract, and no unreviewed real field-evidence class. Both need the existing joint decisions; neither was fabricated here.
- The catalogue reader is read-only, cannot insert pending records, and the synthetic writer cannot connect to the real-source catalogue database. Other domain operations remain HTTP 501 in the review profile. The default `backend.app.main:app` is unchanged and still unconfigured.

## Verification results

| Check | Result |
|---|---|
| Normal Python suite after domain merge and fixes | **95 passed, 2 skipped** (the opt-in disposable-database suite is not configured in this run) |
| Explicit PostgreSQL integration review | **23 passed, 2 strict expected failures**, both for unresolved chainage semantics |
| Frontend schema/test/build check | **170 passed**, build passed |
| Project integrity and pip dependency check | Passed |
| Real browser catalogue request | HTTP 200; correct source metadata, no mocks |
| Actual environment | PostgreSQL 14.24, PostGIS 3.6.1, pgRouting 4.0.0 |

The initial review had 9 passing cases and 4 expected failures. After these corrections, only the two chainage cases remain `xfail(strict=True)`, so a behavior change requires revisiting the documented expectation. This is **not acceptance of submission for real use**. The database cases run only through the explicit integration-test command and never point at the user's normal DSNs. Fabricated geometry and test writes exist only in `mirqab_contract_tests`, separate from the real-source `mirqab_catalog_review` database. Joint QGIS, real corridor routing, embeddings and live model generation are outside this review and are not claimed as verified.

Existing Starlette/AnyIO deprecation and frontend bundle-size advisories remain. The independent environment's installed versions are recorded locally; no shared dependency baseline was edited.

## Running the prepared local review

Prepared checkout:
`C:\Users\user\.codex\worktrees\mirqab-first-batch\mirqab`

Private runtime:
`D:\temp-flutter\mirqab-first-batch-runtime-20261215`

Its credentials, data, hashes, logs and source copy stay outside Git. `.venv312` in the checkout is an ignored local junction to the separately created runtime environment. Do not repair/move that link as if it were a normal directory; the original working copy's environment is separate.

API terminal, from the prepared checkout:

```powershell
.\.venv312\Scripts\python scripts/first_batch_runtime.py serve --runtime D:\temp-flutter\mirqab-first-batch-runtime-20261215
```

This starts only the marked review cluster if needed and serves the read-only catalogue profile at `http://127.0.0.1:8035`. It validates the private runtime marker, cluster identity and pinned source/contracts. It does not alter `backend.app.main:app`.

UI terminal:

```powershell
cd frontend
$env:VITE_API_BASE_URL="http://127.0.0.1:8035"
npm run dev -- --port 5195 --strictPort
```

Open `http://127.0.0.1:5195`, enter the workspace, then **Data selection / اختيار البيانات**. Choose `history` and its explicit hash version. Dashboard/map records remain labeled previews; selecting metadata does not activate analysis.

To reproduce the opt-in database review from the checkout root:

```powershell
$env:MIRQAB_FIRST_BATCH_STATE="D:\temp-flutter\mirqab-first-batch-runtime-20261215\state.private.json"
.\.venv312\Scripts\python -m pytest tests/integration_first_batch.py -o addopts='' -q -rxX
```

To inspect or stop only the owned review cluster after stopping the API:

```powershell
.\.venv312\Scripts\python scripts/first_batch_runtime.py status --runtime D:\temp-flutter\mirqab-first-batch-runtime-20261215
.\.venv312\Scripts\python scripts/first_batch_runtime.py stop-db --runtime D:\temp-flutter\mirqab-first-batch-runtime-20261215
```

For a new runtime, first create a separate Python 3.12 environment and install this branch's `requirements-dev.txt`. Fetch the pinned domain commit, then use that environment's Python with `scripts/prepare_first_batch_review.py --runtime <new-private-directory> --pg-bin <PostgreSQL-bin> --archive <original-ZIP>`. The script creates a new cluster, checks the original hash and shared files, and refuses to initialize over an existing cluster. It never applies migrations to an existing DSN. Keep the runtime outside the checkout and do not archive/upload its private state or raw data.
