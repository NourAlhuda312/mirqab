"""One transaction, one fresh database. Never promote evidence during import."""

import json
import os
from datetime import UTC, datetime

import psycopg
from psycopg.types.json import Jsonb

from scripts.intake import digest, intake, manifest, osm, raw, save


def load(c, bundle=None):
    tables = intake() if bundle is None else bundle["history"]
    records = (
        tables["historical_road_assessments"]
        + tables["historical_distress_observations"]
    )
    version = manifest["original_archive_sha256"]
    c.execute(
        "INSERT INTO geofix.dataset VALUES('history',%s,'GeoFix','historical',%s,146)",
        (version, version),
    )
    register = []
    for source, key, year, period in zip(
        manifest["sources"],
        ["NAJ2021", "NAJ2024", "RAB2018"],
        [2021, 2025, 2018],
        ["3/10/2020", manifest["historical_2024_report_survey_period_raw"], None],
    ):
        files = [
            p for p in (() if bundle else raw.glob(source["id"] + "-*")) if p.suffix in (".pdf", ".pptx")
        ]
        sha = digest(files[0].read_bytes()) if len(files) == 1 else None
        retrieved = (
            datetime.fromtimestamp(files[0].stat().st_mtime, UTC)
            if sha and key != "NAJ2024"
            else None
        )
        metadata = {
            "locator": source["locator"],
            "observation_period_raw": period,
            "report_year": 2024 if year == 2025 else None,
        }
        register.append(
            dict(
                **source,
                sha256=sha,
                retrieved_at=retrieved.isoformat() if retrieved else None,
                publication_year=year,
                dates=metadata,
                license="Unconfirmed",
            )
        )
        c.execute(
            """INSERT INTO geofix.source_document VALUES(%s,%s,%s,%s,'research','Unconfirmed',%s,%s,%s)""",
            (
                key,
                source["title"],
                source["url"],
                sha,
                year,
                retrieved,
                Jsonb(metadata),
            ),
        )
    if bundle is None:
        save("research.json", register)
    for n, r in enumerate(records):
        point = "issue_id" in r
        key = r.get("issue_id") or r["assessment_id"]
        source = key.split("-")[0]
        order = n - 130 if point else n
        base = (source, r["source_page"], order, Jsonb(r))
        c.execute(
            """INSERT INTO geofix.staging_record(dataset_id,source_id,source_locator,source_row_order,raw_payload,validation_state)
         VALUES('history',%s,%s,%s,%s,'quarantined')""",
            base,
        )
        args = (key, *base, r["direction"], r["publication_year"])
        if point:
            c.execute(
                """INSERT INTO geofix.observation(observation_id,dataset_id,source_id,source_locator,source_row_order,raw_payload,source_direction_raw,publication_year,
            source_x,source_y,source_station_raw,source_date_raw,category_raw,severity,georeference_status,verification_status,date_precision,source_record_id)
            VALUES(%s,'history',%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,'unlocated',%s,'unknown',%s)""",
                (
                    *args,
                    r["source_x"],
                    r["source_y"],
                    r["station"],
                    r["source_date_raw"],
                    r["category"],
                    r["severity"],
                    r["verification_status"],
                    key,
                ),
            )
        else:
            section = source == "NAJ2024"
            c.execute(
                """INSERT INTO geofix.historical_assessment(assessment_id,dataset_id,source_id,source_locator,source_row_order,raw_payload,source_direction_raw,publication_year,
            source_record_id,road_name_raw,chainage_start_m,chainage_end_m,grain,source_assessment_level_raw,pci,priority_index,source_rank,source_rating_raw,treatment_raw,method_version,date_precision,report_year,source_date_raw)
            VALUES(%s,'history',%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (
                    *args,
                    key,
                    r["road_name"] or None,
                    r["station_start_m"] or None,
                    r["station_end_m"] or None,
                    "section_direction" if section else "network_direction",
                    r["assessment_level"],
                    r["PCI"],
                    r["priority_index"] or None,
                    r["rank"] or None,
                    r["source_rating"] or None,
                    r["treatment"] or None,
                    source,
                    "interval" if section else "unknown",
                    r["report_year"] or None,
                    manifest["historical_2024_report_survey_period_raw"]
                    if section
                    else None,
                ),
            )
    if bundle is None and not (raw / "map.json").exists():
        return
    if bundle is None:
        features = osm()
        sha = digest((raw / "map.json").read_bytes())
        url = (raw / "map.url").read_text().strip()
        retrieved = datetime.fromtimestamp((raw / "map.json").stat().st_mtime, UTC)
    else:
        features = bundle["roads"]["features"]
        info = bundle["osm"]
        sha, url = info["sha256"], info["url"]
        retrieved = datetime.fromisoformat(info["retrieved_at"])
    c.execute(
        "INSERT INTO geofix.dataset VALUES('osm',%s,'OpenStreetMap','provisional',%s,%s)",
        (sha, sha, len(features)),
    )
    c.execute(
        """INSERT INTO geofix.source_document VALUES('OSM','OpenStreetMap contributors',%s,%s,'osm','ODbL 1.0',NULL,%s)""",
        (
            url, sha, retrieved,
        ),
    )
    with c.cursor() as cur:
        cur.executemany(
            """INSERT INTO geofix.asset VALUES(%s,'osm','OSM',%s,'way',%s,%s,'candidate',ST_GeomFromGeoJSON(%s),%s)""",
            [
                (
                    f["id"],
                    "campus" if f["geometry"]["type"] == "Polygon" else "road",
                    f["properties"]["osm_id"],
                    f["properties"]["tags"].get("name"),
                    json.dumps(f["geometry"]),
                    Jsonb(f["properties"]),
                )
                for f in features
            ],
        )


if __name__ == "__main__":
    with psycopg.connect(os.environ["MIRQAB_DSN"]) as conn:
        load(conn)
