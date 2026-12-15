# GeoFix intake audit · 15 December 2026

Read-only inspection before staging. The SHA-256 of GeoFix_AI_Dataset_Package.zip matches data/manifest.json
(67344a8b2dd0200cb4027ee333c071b42d46ce71e3ef36e24e6f484dab1995ef).
Package report dated 11 December 2026. Archive timestamps do not date fieldwork.
Counts agree with docs/DATA.md and the manifest. No original research PDF, PPTX, spreadsheet or GIS source was enclosed. Page references below come from metadata, pending comparison with originals.

## All 24 files

CSV cells are strings at intake. Retain blanks in raw payloads and use NULL in typed columns.
No duplicate assessment IDs or road/direction/start keys, point IDs, source XY pairs or locality years.

| CSV stem | rows × fields | completeness and units |
|---|---:|---|
| historical_road_assessments | 130 × 24 | All lack OSM ID, latitude, longitude and observation day. PCI present throughout. See cohorts below. |
| historical_distress_observations | 16 × 29 | All lack road/OSM ID, lat/lon and resolved day. Native XY, raw station, point PCI, area in m² and severity populated. |
| pcbs_localities | 10 × 10 | Complete annual projections in persons, code 150920, 2017–26. |
| data_sources | 18 × 5 expected | NAJ2024 alone has 7 fields. Rejoin fields 4–6 with commas and quote that value in a derivative. Preserve original license field 7. |
| field_survey_template / maintenance_issues | 0 × 30 / 0 × 19 | Headers only. No current survey or coverage evidence. |

GeoJSON inventory, exchange order longitude then latitude in degrees

* campus_reference_points 2, provisional_campus_buffers 2 (500 m around points), study_area 1 (download rectangle 35.210,32.210 to 35.258,32.240). Retrieval aids only.
* historical_distress_provisional 16. Exact issue ID multiset match to the point CSV. Candidate range 35.21966–35.22221 E, 32.22683–32.22725 N. Never add to counts.
* administrative_boundaries, buildings, campus_boundaries, facilities, land_use, maintenance_issues and roads each have zero features. Real-world counts unknown.

Supporting files are README.md, data_dictionary.md, data_quality_report.md, fetch_osm.py, overpass_query.ql, requirements.txt and schema.sql. These are documentation and acquisition/design aids.

## Source decisions and remediation

* RAB2018 / R03 (thesis Table 4.4, PDF 111, printed 97) ready for historical tabulation only. 30 network directions, 15 R and 15 L. All have study road IDs, PI and rank. All lack street names, station bounds, report year, rating and treatment. Verify road references against pp114–116.
* NAJ2024 / R02 needs register repair and visual table review (pp32–39). Survey November–December 2023 per manifest p26, report 2024, publication 2025. All 100 lack road ID, PI and rank. Preserve reported ratings and treatments even where inconsistent. Each direction starts at 0 with no gaps or overlaps in source order. Yafa 12 to 1200 m, Tunis 12 to 1150 m, Al-Maktoum 26 to 2530 m per direction. Combined 96 × 100 m, two terminal 50 m and two terminal 30 m. Do not pool with network PI or point PCI.
* NAJ2021 / R01 slide 9 unresolved. All 16 say right and 3/10/2020 (ambiguous), published 2021. Two backward station steps, 193.53 to 187.48 and 244.98 to 232.73. Preserve original sequence. EPSG:28191 on map slides cannot establish table CRS. Obtain independent controls, original GIS, route origins, increasing orientation and R/L dictionary before matching any cohort. Keep unlocated. Research reuse rights unconfirmed.
* PCBS needs full table and terms verification. City context only. DATA_PALESTINE derivative not obtained, its listed CC BY does not establish original terms.
* CAMPUS_OLD, CAMPUS_NEW and UNIVERSITY ready for identity checks only. OSM and GEOfabrik need dated extraction with © OpenStreetMap contributors ODbL attribution. Review both polygons, public access, connections, EPSG:32636 and proposed 500/200 m buffers with Nour before adopting an AOI.
* GEOMOLG and GEOMOLG_CATALOG unresolved, require authorized access, coverage, date and rights checks. NOTES absent and unverified. OPEN_DATA, MUNICIPAL and MDLF unresolved for current conditions. Request authorized dated observations and survey coverage including sidewalks and drainage. No observations cannot establish absence of defects.
* RING2017 and JOURNAL2023 unresolved, no rows. Obtain originals and permission before extraction or redistribution.

No source is ready for current operational ranking or routing. Keep raw archives, register derivatives and restricted evidence local.
