# Service map display

Open **Map View → Service map**. **Design preview** remains the default and keeps its original schematic interaction. The two modes do not share features, source claims, filters, issue details or priority lists. Preview notifications are disabled in service mode. Both modes support Arabic/RTL and English/LTR.

## Available implementation

`src/features/map/ServiceMapPanel.tsx` consumes the existing `search_assets` operation through the validated API client. It requests up to 200 records explicitly, supports loading/cancellation/retry/error/empty/insufficient-evidence states, and clears earlier results when the dataset version, AOI, historical preference, bounds or selection revision changes. The returned provenance must match the requested dataset version.

The panel accepts a frontend-only `ReviewedMapSelection`: the existing search context plus an independently reviewed extent in Leaflet order `[[south, west], [north, east]]`. This prop is an integration boundary, **not an approval mechanism or new HTTP contract**. Its future provider must establish the approved dataset/version/AOI association, readiness and extent before supplying it. Numerical checks alone do not establish approval.

`src/components/MapPanel.tsx` displays accepted GeoJSON using React Leaflet. The renderer and its CSS load only when there are displayable results. Map instances are replaced on context/result changes because their initial bounds and GeoJSON data are not mutable React Leaflet props. The map handles GeoJSON coordinate order through Leaflet; no manual coordinate swap, fabricated center or derived campus bounds is used. Source IDs use DOM text content in tooltips rather than source HTML.

The viewer currently has **no basemap and makes no tile requests**. A reviewed tile-provider configuration, attribution and usage-policy check remain a separate integration step. Zoom controls work on the service geometry itself.

## Display checks and source preservation

- Standard Point, MultiPoint, LineString, MultiLineString, Polygon, MultiPolygon and GeometryCollection shapes are supported. Positions must contain two or three finite numbers with longitude/latitude in range. Rings must be closed; nested shapes must have the required structure.
- Geometry with unsupported structure, out-of-range projected XY, legacy `crs` members or excessive renderer size/depth is withheld. It is **never transformed, repaired or assigned coordinates**. These checks do not validate CRS provenance, topology, direction or georeferencing. In-range numbers can still describe the wrong location.
- Null geometry and server-declared unlocated IDs remain visible in a deduplicated table. An ID marked unlocated is not plotted even if the response also contains geometry for it. Invalid geometry appears separately as unavailable for display.
- Duplicate feature IDs make the collection ambiguous and reject the response. Renderer limits are 1,000 features, 100,000 coordinate positions per response and geometry nesting depth eight; crossing a geometry budget withholds affected geometry. These are display safeguards rather than dataset quality criteria.
- No original source property is changed. The map layer receives geometry and record IDs only; source chainage, direction and native XY remain untouched in the response. Observation editing and a schema-backed source-detail panel are not implemented here.
- Source warnings and citation IDs are shown as original text. Including historical evidence is explicitly labeled and never reclassified as current conditions.
- A non-null `next_cursor` produces a partial-results notice. The current search input has no cursor field, so the interface does not fabricate a pagination request or claim a complete inventory.

## Still blocked before live integration

The application intentionally supplies **no reviewed selection** yet. It has no approved AOI/bounds provider, and the dataset catalogue alone cannot create one. The production view therefore shows its waiting state, disables loading, makes no asset-search request and mounts no map. Selecting catalogue metadata does not bypass this gate. See [DATA_SELECTION.md](DATA_SELECTION.md) for the unresolved version namespace and AOI binding questions.

Badri's domain modules and the shared API/MCP definitions are unchanged. The existing backend still returns HTTP 501 for asset search. Real data ingestion, GIS validation, saved observations, route/prioritization analysis and grounded chat answers remain pending in their owning modules.

## Validation

On 14 December 2026, `npm run check` passed API schema synchronization, **94 frontend tests** and the production build. The unchanged backend baseline passed **26 Python tests**; `python -m scripts.check_project` also passed.

Browser checks covered the real production waiting gate in Arabic/English, 390px RTL without overflow, no premature map/tile/search requests, the actual asset endpoint's HTTP 501 response, and the actual Leaflet renderer using an isolated browser-only synthetic context and intercepted response. They also checked unlocated/invalid geometry rows, partial results, escaped tooltip source text, working zoom and removal of stale geometry after an AOI change. These fixtures are not campus observations, production defaults or a successful domain-service implementation. No test-only IDs are included in the production JavaScript.

Implementation references: [React Leaflet map lifecycle](https://react-leaflet.js.org/docs/api-map/), [React Leaflet GeoJSON props](https://react-leaflet.js.org/docs/api-components/) and [GeoJSON RFC 7946](https://datatracker.ietf.org/doc/html/rfc7946).
