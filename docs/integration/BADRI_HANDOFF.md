# Integration corrections for Badri

Review branch: `integration/NourAl-Huda-badri-first-batch`.
Domain base: `0989bae178af36cdacc114a309654948ef4cd3f4`, merged in `210ab04`.
The target review branch is Nour's feature branch, not `main`. No changes have
been applied to either contributor's feature branch or to `main`.

## Files taken on for this increment

| File | Correction |
|---|---|
| `gis/services.py` | Fetch one extra search match; warn on truncated results; trim features and citations together. No continuation cursor is invented. |
| `backend/app/adapter.py` | Use one existing catalogue association rule for listing and pending submission. Insert only if the source belongs to the requested dataset; otherwise reject with `INVALID_ARGUMENT`. |
| `tests/first_batch_support.py` | Exercise domain modules in the merged checkout while retaining the original source-hash/cluster checks. |
| `tests/integration_first_batch.py` | Source association, empty/cross-snapshot rejection, actual pending writes, search boundaries and existing review gates. Only chainage cases remain expected failures. |
| `frontend/src/features/map/ServiceMapPanel.test.tsx` | Confirm an actual partial-result warning remains visible with a null cursor. The interface code/design is unchanged. |

These fixes use existing request/response fields and current tables. Canonical
schemas, the service protocol, migrations, dependencies and the default HTTP
startup remain unchanged. The real-source review server still exposes only
`list_datasets`; synthetic search and submission checks run in a separate DB.

Before modifying the same areas, fetch and review this branch. Reuse the two
focused fix commits rather than reimplementing them. A cherry-pick or merge into
another contributor's branch requires that contributor's coordination; this
handoff does not perform it.

## Still needs joint decisions

- Chainage: optional endpoints/equal endpoints versus strictly increasing pairs.
  Preserve raw station and direction text; do not fill unknown endpoints.
- Source onboarding for empty datasets and immutable dataset/version binding.
  This fix enforces the existing catalogue association; it is not a new registry
  or a database constraint against administrative changes.
- Approved AOI/bounds delivery and real road/sidewalk data acceptance.
- Unreviewed field-evidence class and uncertain submission/retry receipt policy.
- Production service composition and operational checks for routing/RAG/MCP.

## Verification

- Python: 95 passed, 2 skipped (the separate opt-in disposable-DB suite).
- Explicit private PostgreSQL review: 23 passed, 2 strict expected failures
  for the unresolved chainage cases.
- Frontend: 170 passed; schema synchronization and build passed.
- Project-integrity and dependency checks passed.

See [the review record](FIRST_BATCH_REVIEW.md) for the isolated-runtime commands,
real-source counts, limitations and reproduction steps. Private credentials,
raw research files and generated test data are not included in the repository.
