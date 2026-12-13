# GIS methodology and review

1. Register and hash original sources. Acquire a real bounded OSM snapshot, preserving namespace/ID, tags, timestamps, query and rejected/repair records.
2. Verify both campus polygons, select public connecting roads and review connectivity/access. The existing rectangle and point buffers are retrieval aids, not a final AOI. Proposed 500m campus and 200m road buffers require review.
3. Confirm historical source CRS, independent control accuracy, route origin, increasing-chainage orientation and raw direction meaning. Do not geolocate by street name or station alone. Keep unresolved records unlocated/provisional.
4. Stage rows losslessly with raw payloads and locators. Preserve point/section/network grain, unknown dates, source methods and terminal section lengths. Separate historical evidence, OSM attributes, candidate geometry and reviewed current observations.
5. Exchange GeoJSON in WGS84 [longitude, latitude]. Review the metric working CRS, proposed EPSG:32636, before distance/area/buffer analysis. ST_Transform changes coordinates; ST_SetSRID only assigns an identifier. Confirm geometry validity and units.
6. Implement deterministic spatial filtering and transparent cohort-specific screening. Weights sum to one; missing required factors are excluded with reasons, not zero-filled. Do not substitute pavement PCI for a sidewalk accessibility rubric.
7. Build a versioned directed routing graph from reviewed roads. Preserve legal access/mode, source/target vertices and forward/reverse costs in metres. Distinct disconnected vertices return no_path; the same valid vertex has zero distance and no edges.
8. Validate independently in QGIS: CRS/counts, geometry, historical direction/chainage samples, terminal sections, distance/buffer samples, crossings, components and permitted route edges. A visible crossing is not necessarily a graph intersection.
9. Keep an actual review record with implementer, reviewer, dataset/method/network versions, expected/actual result and source evidence. Both contributors should perform concrete GIS checks and explain the results.

Required examples before claiming readiness: lossless 130+16 reconciliation without double counting, missing-data behavior, candidate-CRS quarantine, both directions and short terminal lengths, exact boundary predicates, one-way/restricted/disconnected/same-vertex routing and a QGIS-vs-SQL distance check. These are future domain checks, not passed features.

Repeated answers must bind validated arguments, dataset/AOI/network/method/corpus/embedding/model/prompt/schema/access versions and expiry. Changing any relevant version invalidates a cache hit. Retrieved documents are evidence, not executable instructions; every RAG claim needs an exact page/slide and date. Insufficient evidence causes abstention.
