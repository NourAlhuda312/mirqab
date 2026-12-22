# Observation journey

Open **Add observation** in the workspace navigation. This three-stop form uses the existing midnight indigo and mist visual style, bundled Cairo/Montserrat fonts and Arabic/English language modes. Road/sidewalk choices, category suggestions and severity controls update a live observation card. On mobile the card appears at the review stop; optional source details stay collapsed until needed. Motion is disabled when reduced motion is requested.

## What works

1. **The observation:** choose road or sidewalk, enter an original description/name and optionally describe severity. Severity is evidence supplied by the user, not a calculated maintenance priority. Suggestion text uses the active language; switching language preserves already entered source text.
2. **Place, time and evidence:** explicitly choose a field visit or historical document; enter a source locator, date precision, known coordinates and optional source details. Dataset/version selection uses the existing Settings panel; source choices come only from the selected catalogue record. The form retains its draft when navigating to Settings and back.
3. **Review and send:** inspect the card and any additional source values, return to edit, or send through the existing validated `create_observation` API operation when the draft is eligible. A receipt must match the submitted record ID and declare `pending_review`; only then does the interface display **Sent for review** and lock the submitted draft. Starting another observation creates a new ID and empty draft.

The form is loaded on demand. It has no storage service, localStorage/IndexedDB draft persistence, photo uploader or invented map location. Drafts live in memory while the workspace remains mounted; refreshing, returning to the landing page or closing the tab clears them. Language preference continues to use the existing locale storage.

## Validation and source preservation

- Empty optional strings and numbers become `null`, not zero. Explicit zero remains zero, including chainage, row order, GPS accuracy and coordinates.
- Coordinates must be finite, in latitude/longitude range and supplied as complete pairs. Native X/Y also require a complete finite pair. No CRS conversion, campus-center default, map pin or location verification is performed.
- Raw direction, station/chainage text, names, source date and source CRS remain exactly as entered. Numeric chainage fields use meters and must be nonnegative and ordered; the form never parses or reverses the original station/direction to invent them.
- Exact days must be valid calendar dates. Intervals require valid ordered endpoints. Month-only evidence stays month precision: the date/interval fields remain `null`, the entered month is preserved in raw data and, when no original raw date text was supplied, in `source_date_raw`. No first day is manufactured.
- Report/publication years are separate fields and never become observation dates. Reviewer and reviewed timestamp remain `null`.
- The original draft values, chosen asset kind, evidence origin and selected dataset version are retained in `raw_payload`, which is already part of the existing schema. No top-level shared field was added. A dataset version in raw metadata is not a new server-side version enforcement guarantee.
- Historical document observations remain historical. Supplied geographic coordinates are only candidate locations; native XY alone does not become latitude/longitude. No submitted record is assigned `verified_current` or verified georeference status by this interface.
- `photo_reference` is a text reference. It neither uploads a file nor loads source-supplied HTML/URLs. Preview content uses normal escaped React text.

## Sending and cancellation

The draft needs a selected available dataset and an explicitly chosen registered source. Missing metadata never falls back to preview IDs. The observation ID is generated once per logical draft and retained during edits/retries. Duplicate submits are blocked while a request is pending. Navigation away cancels in-flight work; dataset/version/source-catalogue changes invalidate earlier results. Confirmed receipts survive ordinary workspace navigation while their selection scope remains unchanged.

HTTP 501/validation/data-not-ready responses do not announce success. Timeout, cancellation and uncertain transport outcomes retain an explicit receipt-uncertainty note, including after a selection change. Aborting a POST does not prove that a server write was rolled back. There is no automatic retry, new record ID per retry, idempotency guarantee or receipt lookup endpoint; server-side duplicate handling and a way to reconcile uncertain outcomes remain integration decisions.

The current backend still returns HTTP 501 for `POST /v1/observations`. Eligible historical-document requests and receipt display are prepared; real persistence is not implemented in this increment.

## Shared-model gap for field observations

The existing `EvidenceClass` enum has historical classes, OSM classes, `verified_current` and `synthetic_test_only`, but **no class for a real unreviewed field observation**. Assigning one of the existing classes to a new field note would falsely change its source or verification status. The UI therefore supports the entire field-note drafting/review experience but visibly blocks its submission.

A coordinated shared change must define the unreviewed field-evidence class and its allowed lifecycle, source/dataset registration and validation before this gate can be removed. That change would update the canonical schema and dependent generated/API/MCP declarations and tests together. This increment does not edit those definitions or select a new enum value on behalf of the domain implementation. Dataset/source catalogue and observation persistence services also remain pending.

## Checks

On 14 December 2026, `npm run check` passed schema synchronization for all eight existing API operations, **129 frontend tests** and the production build. **26 Python baseline tests** and the project integrity check also passed, with backend/shared/domain files unchanged. Vite reports an advisory for the existing main bundle now exceeding 500 kB; the journey module/CSS themselves are separate lazy chunks.

Browser checks covered desktop Arabic/English, mobile 390px RTL without horizontal overflow, a preview card shown only on mobile review, draft preservation across Settings, field-note gating, paired-coordinate errors, raw station/direction/XY preservation, month precision, and the **actual** observation endpoint returning HTTP 501. A separate intercepted test-only receipt checked the accepted/locked state; it is not evidence of working persistence. Test-only catalogue IDs and geometry are absent from production JavaScript. Footer spacing was checked so the floating assistant does not cover navigation actions.
