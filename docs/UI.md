# Interface behavior and checks

The landing page opens first. Its schematic scene supports three process stages, independently toggled road/sidewalk/evidence layers, selectable scene points and a movable reveal line. These controls explain the proposed workflow; they do not perform GIS analysis. The workspace and assistant can be opened directly from the landing page.

The language control switches the entire interface between Arabic and English and remembers the choice in local browser storage. Arabic is the initial language when no choice is stored. Arabic uses RTL and Cairo Variable; English uses LTR and Montserrat Variable. Fonts are bundled through Fontsource; no Google Fonts request is needed. The font license notices are in `frontend/public/licenses/`.

Interface labels, sample record labels, help text, placeholders and service errors use the selected language. User questions, notes and original source/citation content retain their original text. Record IDs, color codes and numerical values are identifiers rather than translated prose. Machine values in selects and API requests stay stable when display labels change. Add future interface copy to `frontend/src/locales/ar.json` and use the locale context in `frontend/src/i18n.tsx`.

The assistant uses the shared validated API client and sends the selected interface language to `/v1/chat/query` when an approved dataset/AOI context is supplied. Until real selection is implemented, submitting a question shows a localized selection-required state without sending `unconfigured` identifiers. A backend HTTP 501 remains an explicit unavailable state, not an answer. Response validation, cancellation, timeout, and stale-selection protection are documented in `frontend/API_CLIENT.md`. Opening the dialog locks background scrolling; Escape closes it and restores focus. Keyboard submission supports Enter, Shift+Enter and composition input.

Manual regression checklist:

1. Change language on the landing page, reload and verify the selected language, font and direction remain correct.
2. Use each process tab with pointer and keyboard; toggle all three layers and move the reveal control. Open the workspace and return to the landing page.
3. Visit every navigation screen in both languages. Check filters, notifications, issue details, plan controls, style guide and chat. No duplicated bilingual interface labels should appear.
4. Select a translated area filter and search a translated road/category. Display translation must not change filter machine values.
5. Send a question to a running backend. Verify the request language, loading state and honest 501 response. Stop the backend and verify the localized connection error. Do not treat this as a successful analytical answer.
6. At desktop and mobile widths, check overflow, dialog bounds, background scroll locking, Escape and focus restoration. Test reduced motion and keyboard access.
7. Keep preview notices visible. Schematic screen positions, sample scores, relative sample days and session-only plans are not verified campus observations, geographic coordinates or computed routes.

The service-map display is prepared behind the approved-AOI gate; live data binding, saved observations, server-generated priorities, routes and grounded answers remain pending. See STATUS.md and CHECKS.md.


The workspace header now has a Data selection shortcut to Settings. The panel loads actual dataset metadata, requires an explicit dataset/version pair, shows availability, record counts and source IDs, and leaves study-area selection disabled until an approved AOI service exists. The panel and its historical-evidence preference do not replace the design-preview map or metrics. See frontend/DATA_SELECTION.md for current behavior and integration requirements.


Map View now offers separate Design preview and Service map modes. The service view excludes schematic features, sample filters and issue details; its load action stays disabled until an independently approved context and extent can be supplied. A lazy React Leaflet viewer, geometry display guards, cancellation/stale-result handling, unlocated-record table and partial-results notice are prepared without modifying domain services or HTTP contracts. No basemap is configured. See frontend/MAP_VIEW.md for the integration boundary and checks.


Add observation opens a three-stop journey with illustrated road/sidewalk choices, progressive source details and a live review card. Drafts survive navigation to Settings within the workspace, but are not persisted across reloads or leaving the workspace. Optional unknown values remain null; source direction, station and native coordinates are preserved. Submission uses the existing observation operation and only a matching pending-review receipt produces success. New field-note submission is gated until the shared model can represent unreviewed field evidence; actual storage remains unavailable. See frontend/OBSERVATIONS.md for validation, the model gap and checks.


Assistant responses now distinguish evidence classes, source observation periods and publication years, label source warnings, and offer expandable result provenance/record/processing-trace details. Original source content stays unchanged; unknown values and absent citations remain explicit. The dialog shell, opening state, fonts and composer retain their existing design. The normal approved-context gate and unavailable service behavior are unchanged. See frontend/CHAT_EVIDENCE.md for response scoping and validation.
