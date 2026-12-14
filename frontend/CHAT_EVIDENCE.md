# Chat evidence and result provenance

This increment completes presentation of the existing `ChatResult` envelope. It changes only assistant-message content and adds a dataset-version response guard; the dialog dimensions, header, composer, opening state, fonts and existing visual style remain unchanged.

## Cited evidence and warnings

- Each answer keeps its own citations and warnings. Source title, source ID, locator, observation-period text and publication year are shown separately. Source/user text is preserved in its original language and escaped as text, including HTML-looking content.
- Evidence labels retain all seven existing classes. Historical unmatched, unconfirmed-CRS and provisional-location evidence remain distinct. OSM attributes are not field-verified observations; OSM feedback is not presented as maintenance-condition evidence. Synthetic evidence is explicitly labeled test-only. A `verified_current` label is described as a classification reported by the service, not an independent UI verification.
- Historical citations include a notice that they do not establish current conditions. Publication year is not used to infer an observation year or period. Raw source periods/locators, including direction and chainage, are not parsed or rewritten.
- Missing citations are explicit: the answer cannot be checked against cited references. Missing fields are labeled **Not supplied**, not filled with a latest version, guessed date or zero. Numeric zero stays zero. Empty warning arrays do not establish completeness; this qualification is available in the result details.
- A populated warning list has its own heading. Original warning text is not translated, parsed as HTML or automatically linked.

Citation links use a parsed HTTP(S) URL only when it has a host, no credentials and no control/space/backslash ambiguity. Unsupported links remain unlinked references. Links open only on user action with `noopener noreferrer`; rendering a citation does not fetch its page, preload its document, bypass a restricted source or verify its authority.

## Provenance and record details

The optional **Result provenance** section shows the response request ID, dataset/method/corpus/embedding/network/AOI versions, raw computation timestamp and cache flag. Computation time is clearly separate from observation time. A cached or newly computed result does not itself establish source freshness. Nullable version fields stay unknown rather than becoming an implicit default.

When supplied, the reported processing trace retains tool IDs, localized statuses and durations, including zero milliseconds. This is a display of the returned trace, not frontend tool execution or evidence that its method has been validated.

The optional **Records in this response** section lists returned feature IDs and location availability, plus a deduplicated union of explicit unlocated IDs and null-geometry IDs. A record explicitly marked unlocated is not described as located even if geometry was also provided. Feature entries are not joined or repaired; their presence is not treated as proof of geometric validity. No map, coordinate conversion, AOI, location or route is manufactured inside the chat. Missing locations do not mean zero maintenance issues.

## Response scope and unavailable services

Before any response is appended, `provenance.dataset_version` must match the dataset version actually sent with that question. A mismatch becomes an `INVALID_RESPONSE` client error and does not expose the mismatched answer/citations. This does not independently verify the dataset-ID/version namespace or AOI association; those existing shared-model gaps remain unresolved.

Cancellation, close and dataset/AOI/selection-scope changes continue to suppress stale responses. Selection changes clear earlier conversation evidence, expanded provenance and records along with the answer. HTTP failures do not receive invented citations or provenance. `no_path` and `insufficient_evidence` remain distinct outcomes while retaining any evidence actually supplied with them. An empty answer string is labeled explicitly rather than replaced by a fabricated answer.

The normal application still has no approved dataset/AOI chat context, so it does not send an unconfigured analysis request. The actual backend remains HTTP 501 until an implementation is explicitly attached. No shared schema, backend/domain/MCP implementation, Groq configuration or key handling is changed here.

## Checks

On 14 December 2026, frontend schema synchronization, **169 frontend tests** (40 additional evidence/provenance checks) and the production build passed. The unchanged **78 Python tests** and project integrity check also passed. The already documented frontend bundle-size and Starlette/AnyIO advisories remain unchanged in kind.

Tests cover every evidence class, safe/unlinked URL cases, source text escaping, distinct observation/publication/computation dates, null versus zero, per-answer metadata isolation, version mismatch, cancellation/stale scope changes, optional record/trace details and Arabic labels.

Browser checks confirmed the same desktop dialog bounds before/after a response, Arabic/English source-text preservation, 390px RTL without document/log overflow, long identifiers, optional provenance/record expansion, no source/tile auto-fetch and clearing of old evidence. The actual endpoint returned HTTP 501. Successful answer/evidence rendering used an isolated browser-only context and intercepted synthetic responses; it does not demonstrate working RAG, LLM generation, factual campus evidence or domain service readiness. Test-only identifiers are absent from production JavaScript.
