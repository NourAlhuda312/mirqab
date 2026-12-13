# Data sources and readiness

The source manifest is data/manifest.json. Raw documents and datasets are kept locally under ignored folders and are not included in this repository.

| Evidence | Count / period | Limit |
|---|---|---|
| Rabaya thesis | 30 historical directional network assessments, thesis 2018 | Original study road IDs; no verified OSM crosswalk |
| Fall 2024 report | 100 directional sections: Yafa 24, Tunis 24, Al-Maktoum 52 | Survey period **November 2023 to December 2023**, report PDF p26; exact row dates unknown |
| 2021 presentation | 16 individual historical distresses, slide 9 | Date raw 3/10/2020 ambiguous; native XY/CRS not independently confirmed |
| Provisional distress GeoJSON | Same 16 observations as the CSV | Candidate positions, not 16 additional records or current evidence |
| PCBS | 10 projection years 2017-2026 for Nablus locality 150920 | City context, not population of a campus buffer |
| Roads and campus polygons | Not acquired | No real network or final corridor is bundled |
| Current issues / sidewalks / drainage | No verified observations | A real dated field or authorized municipal survey is required |

There are 96 historical 100m sections, two 50m terminal sections and two 30m terminal sections. Preserve lengths, source row order, chainage and raw R/L/right labels. Network-, section- and point-level PCI/PI cannot be silently combined. Unknown values remain NULL. The source register NAJ2024 CSV row needs a quoting correction in a derived copy before import; the source is preserved.

Register each local original by hash, URL, title, locator, observation/report/publication/retrieval dates and reuse terms. Research access does not by itself establish redistribution rights. GeoMOLG remains restricted and optional; no login bypass is part of this project. OSM tags/Notes do not establish current damage. Store native XY and candidate transform separately until the source CRS and independent controls are validated.

Sources are linked in the manifest: the 2021 presentation, the Fall 2024 pavement report and Rabaya's 2018 thesis. The uploaded abstract is supporting context, not a separate row-level dataset. Course slides support the analytical process, CRS/measurement checks, PostGIS predicates/indexes and independent validation. They do not turn project-chosen buffer distances into engineering regulations.
