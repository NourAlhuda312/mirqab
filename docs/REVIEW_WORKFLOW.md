# Report review

Open **Report review** in the sidebar or from Project administration. The
existing Arabic/English interface and map-first reporting flow remain available.

## Local reviewer access

The review queue, detail and decision endpoints require a bearer key. Reviewer
name comes from server configuration, never from a decision body. The key stays
in browser memory, clears on reload/lock and is never written to localStorage.
This is a single configured reviewer for the local course demonstration; it is
not a multi-user production identity system. Public reporting needs no review key.

For the prepared, explicitly owned local runtime:

```powershell
.\.venv312\Scripts\python -m scripts.configure_review --runtime <runtime-directory> --reviewer-name "Your reviewer name"
.\.venv312\Scripts\python -m scripts.run_project --runtime <runtime-directory>
```

`configure_review` checks the runtime purpose, marker, database name/host and
cluster identity. It adds migration 005 if absent and creates
`reviewer.private.json` beside the existing private runtime state. It never
prints the key or changes an existing reviewer configuration. Copy the `token`
locally into the review access form; do not send it in chat or commit it.
Alternatively, configure `MIRQAB_REVIEW_TOKEN` (random, at least 32 characters)
and `MIRQAB_REVIEWER_NAME` server-side. Docker passes these only to the API.
Apply migration 005 as the database owner before starting an existing runtime.
Fresh `prepare_completion` databases include it. Docker execution remains unverified.

## Review steps

1. Select a pending report. Compare the original point, source, description,
   street and landmark. A reviewer can correct the point inside the project area;
   the original payload and coordinates remain unchanged.
2. Enter a real evidence/inspection/document reference and confirm checking it.
   This version has no photo upload. No attachment or field inspection is invented.
3. Inspect possible duplicates within 30 metres. Candidates show type, street,
   description, submission time, distance and current review state. Nearby does
   not mean duplicate. After correcting the point, refresh candidates at that
   point and re-check duplicates. A rejected duplicate can link another report;
   self-links and unknown IDs are rejected.
4. Record condition need, exposure and access impact from 0 to 1. Larger means
   greater priority. Unknown remains blank, including on rejection. Zero is valid.
5. Approve or reject with a nonblank reason. Approval requires all three checks,
   an evidence reference, valid in-project coordinates, all factors, and no
   duplicate link. Rejection can preserve missing factors and unchecked items.

The server records the authenticated reviewer name and its decision time. A
matching receipt is required before the UI announces success. Decisions survive
reload. There is no reopening/editing operation in this version.

## Persistence and public behavior

- Migration 005 adds `geofix.report_review`: unique report ID, unique UUID decision
  ID, reviewer/time, reason, checks, evidence summary, duplicate link, reviewed
  point, three factors and the exact request for retry reconciliation.
- Original submissions stay in `pending_observation` as immutable source content.
  An advisory transaction lock and uniqueness constraints serialize decisions.
  Exact authenticated retries return the same decision/time; different final
  decisions return HTTP 409. The runtime role has SELECT/INSERT on decisions,
  without UPDATE/DELETE. Database owners can administer/clean their test fixtures.
- Approved reports show a check mark on the public map. Pending reports stay dashed;
  rejected reports leave the public map and remain in the reviewer queue/history.
  Database status overrides an old optimistic pending marker. A successful review
  refreshes the public map data without needing a full page reload.
- The contextual assistant states whether a report is pending or administratively
  approved, includes reviewer/time, and explains scores using recorded factors.
  Approved reports are ranked together, separately from generated simulations.
  The existing advanced asset-ranking endpoint retains its asset cohorts.
- Classification is `reviewed_report_not_field_verified`: administrative approval
  does not establish a current field survey or that repair was performed. No
  historical data is promoted, dated anew, or assigned invented coordinates.
- Mutable contextual results remain uncached. The historical vector corpus and
  existing read-only MCP tool names are unchanged; no LLM can call review writes.

## Contracts

Authenticated POST operations: `/v1/reviews/list`, `/v1/reviews/detail`,
`/v1/reviews/decide`. Detail optionally takes a corrected latitude/longitude pair
for duplicate suggestions. Queue status filtering is explicit; the first 100 are
returned with `has_more`. A decision body cannot supply reviewer identity/time.
OpenAPI includes bearer security; schemas and generated frontend/MCP declarations
are synchronized. Public workspace metadata adds optional `review_state` and map
chat adds optional `include_reviewed`.

## Validation, 2026-12-16

180 frontend tests, 140 normal Python tests (2 opt-in DB tests skipped), and 27
actual HTTP/database integration checks passed. Tests cover unauthorized/spoofed
review access, missing checks/factors/evidence, invalid location, duplicate links,
idempotent retry, concurrent competing decisions, preserved source payload,
restricted database privileges, approved chat classification and separate ranking.
Schema/build/integrity checks passed. Actual browser approval/rejection, map/chat
updates, final read-only display, reload persistence and Arabic/mobile passed.
Community tiles were blocked during automation. Only explicitly created test
reports/decisions were removed; existing user reports were preserved.
