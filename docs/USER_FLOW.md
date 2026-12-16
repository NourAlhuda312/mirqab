# Map-first reporting

The application opens on the actual OSM map and automatically loads the project
scope. A single visible notice distinguishes simulated observations from new
unreviewed reports. Dataset IDs, hashes and source registration are internal
configuration for ordinary reporting.

## Everyday use

1. Open the map, inspect category pins, filter problem types or toggle simulation
   and new pending reports. No dataset selection or separate load-map action.
2. Choose **Report a problem**. Step 1 asks where: use geolocation only after
   pressing the button, tap the map, drag the pin or explicitly choose map centre.
   Permission denial has a manual fallback. Street names come from OSM and are
   optional; a nearby landmark is free text. No location is guessed on opening.
3. Step 2 asks what: road/sidewalk, a visual category and an optional description.
4. Step 3 shows the chosen location and summary. Sending waits for a matching
   `pending_review` receipt. Errors never create a confirmed pin.
5. A successful report appears on the map with a dashed pending marker. Refresh
   reads it from pending storage; it is not merely browser state and never gets
   promoted into verified observations automatically.

Arabic and English are separate modes. The original colours, Cairo/Montserrat,
interactive landing page and advanced source-entry journey remain available.
The floating assistant is hidden during reporting to avoid covering form actions;
the sidebar assistant remains available.

## Project administration

**Project administration** contains research dataset/version/AOI selection and
**Advanced source entry**. Research selection affects analysis and source entry;
the public map keeps the configured simulation layer and the registered field
reporting channel. Raw station, direction, native XY and historical provenance
remain in the advanced journey. Landing-page entry returns to the map.

## Validation

- 174 frontend tests passed, including no research fields in ordinary reporting,
  required location/category, matching receipt and failed-save handling.
- 114 normal Python tests passed (2 separate opt-in DB cases skipped).
- 20 real-service checks passed, including pending read-back for the map, no
  promotion to verified observations and out-of-project rejection.
- Real browser: map on opening; geolocation requested only on click; denied
  permission/manual location; all three steps; actual save; pending pin after
  reload; Arabic at 390px without overflow. API responses were not mocked.
  Community raster tiles were blocked during automation.

`describe_workspace` has additive optional `pending_reports` and `street_names`
fields. No new HTTP operation, DB migration or verification-state promotion was
needed. Live Groq, Docker and independent QGIS limits from the project runbook
remain unchanged.

## Contextual map questions

For the subsequent selected-report/area assistant, street/category filters,
priority explanation, review gap and current validation results, see
[CONTEXTUAL_CHAT.md](CONTEXTUAL_CHAT.md).
