# Maintenance tours

Select approved reports marked with a check on the public map and use **Add to maintenance
tour**. Choose 2–8 distinct stops, a fixed starting report, walking/vehicle mode,
and an open tour or return to the starting report. The indigo panel shows
the network distance, numbered visit order, source references and graph limits.
Changing the selection or settings clears the previous result; stale requests
cannot replace a newer selection. Filtering a selected report out removes it
from the tour. Selection and routes are transient; report/review records persist.

## Two explicit objectives

- **Priority first:** start at the selected starting report, then visit remaining
  reports in descending recorded score: condition 50%, exposure 25%, access 25%.
  Each leg uses the shortest permitted graph path. This order need not minimize
  the total distance, and a lower-priority chosen start remains first.
- **Shortest network distance:** exact directed Held–Karp dynamic programming
  minimizes total graph distance over all selected stops with the start fixed,
  including the return leg when enabled. Eight stops is an explicit limit, not
  an approximate large-fleet vehicle-routing claim.

Only administratively approved `field-notes` reports with complete review factors
inside the returned OSM study area qualify. Pending, rejected, ordinary simulation and historical observations are rejected.
A separately labelled set of administratively approved synthetic test reports is
allowed only as its own tour. Mixing those reports with real submissions is
rejected. Approval is not a field-survey certificate.
The prepared instance currently has only one genuine approved user submission;
another genuine report must be reviewed before a normal multi-stop tour is possible.
Automated/browser tests use temporary, explicitly marked fixtures, then remove only
their own records. Do not approve invented public reports to make a demo look real.

## Graph, distance and access limits

`scripts.configure_maintenance_network` builds a separate, immutable graph from
the existing versioned OSM road/sidewalk LINESTRING assets and original OSM node
IDs. A shared node creates a junction; crossing lines do not imply connectivity.
The prepared graph is `osm-maintenance-v1-615b816d611450b3`, with 20,962 mode edges
from 956 ways. The source snapshot was acquired 2026-12-15, hash
`9cd6704bd9c53294726f7376a3bcc9687aa21b7706f6e3ddd0672ce14c63999c`.
No new coordinates, damage observations or official boundaries were fabricated.
© [OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright).

The baseline respects supported road classes, mode-specific access tags and
one-way direction. Conditional restrictions and unsupported one-way values are
omitted. Missing access is assumed nominally permitted. Turn-restriction relations,
standalone barriers, current closures, surface suitability and crew access have
not been certified. The walking profile is not a wheelchair-accessible profile.
The available extract can yield routes outside the report-selection study area.
This is a provisional planning graph, not current turn-by-turn navigation.

Each reviewed report point snaps to the nearest eligible graph junction within
75 m using PostGIS geography distance; a junction is not necessarily the nearest
point along an edge. A dashed straight connector shows this offset. It is **not a
verified access path**. `total_distance_m` sums only actual network-edge metre
costs; `connection_distance_m` sums straight offsets separately. No travel time,
repair cost or off-network distance is inferred. Coincident junctions may yield
zero network distance. Each leg retains the existing 500-edge service limit.

`pgr_dijkstraCostMatrix` produces directed pair costs; `pgr_dijkstra` supplies
actual leg geometry. No complete permitted order, or a stop outside the snap
limit, returns `no_path` with reasons and no fabricated or partial route.

## API and setup

`POST /v1/maintenance/tour` (`plan_maintenance_tour`) is read-only. It accepts the
OSM dataset/AOI/network versions, distinct observation IDs, selected start,
objective, mode and return flag. The shared generated schema is authoritative.
The result contains reviewed decision IDs, visit order/scores, legs, metre costs,
GeoJSON, exclusions, source citations and provenance. No new MCP write tool or
DB migration/table was introduced.

After preparing a fresh owned local runtime and applying existing migrations:

```powershell
python -m scripts.configure_maintenance_network --runtime D:\Mirqab-runtime
```

The setup script checks the private ownership marker and PostgreSQL system ID,
never replaces the simulation graph, and is idempotent for this graph version.
Startup alone does not build a graph. Keep private runtime credentials out of Git.

## Verification

```powershell
python -m pytest tests/test_tour.py tests/test_answer_presentation.py tests/test_reviewer_environment.py
$env:MIRQAB_COMPLETION_STATE="D:\temp-flutter\mirqab-completion-runtime-20261215\state.private.json"
python -m pytest tests/integration_tours.py -o addopts='' -q
```

Three real HTTP/PostGIS/pgRouting integration checks passed: both objectives and
exact order versus exhaustive pair-route totals, return leg, source/geometry
integrity, pending/duplicate/start rejection, and coincident stops. Unit tests
also cover unreachable directions and supported access/oneway profiles.
Browser checks on three temporary OSM-node fixtures showed 650 m priority-first,
642 m shortest open tour and 865 m shortest round trip (rounded display values).
Arabic and English controls/order/distance and actual route geometry were checked.
These numbers describe test fixtures, not a municipal maintenance plan.

## Persistent test-only comparison

Three user-requested synthetic reports are now prepared on the local runtime.
They retain `synthetic_test_only` classification after technical approval, use
a separate registered course source, and are isolated from real-report priority
cohorts. See [the test-only comparison](TOUR_DEMO.md). The earlier three temporary
browser fixtures described above were removed; these are a different explicit set
requested to remain available.
