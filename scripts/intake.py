"""Audit the pinned local package and prepare reversible, private derivatives."""

import csv
import hashlib
import io
import json
import zipfile
from pathlib import Path

raw = Path("data/raw")
out = Path("data/processed")
manifest = json.loads(Path("data/manifest.json").read_text(encoding="utf8"))


def digest(data):
    return hashlib.sha256(data).hexdigest()


def save(name, data):
    (out / name).write_text(
        json.dumps(data, ensure_ascii=False, indent=2), encoding="utf8"
    )


def intake():
    package = (raw / "GeoFix_AI_Dataset_Package.zip").read_bytes()
    if digest(package) != manifest["original_archive_sha256"]:
        raise ValueError("Archive differs from audit")
    inventory = {}
    tables = {}
    with zipfile.ZipFile(io.BytesIO(package)) as archive:
        for file in archive.namelist():
            blob = archive.read(file)
            name = Path(file).stem
            info = inventory[file] = {"sha256": digest(blob), "bytes": len(blob)}
            if file.endswith(".geojson"):
                features = json.loads(blob)["features"]
                info["count"] = len(features)
                if name == "historical_distress_provisional":
                    candidates = [f["properties"]["issue_id"] for f in features]
            if file.endswith(".csv"):
                fields, *rows = csv.reader(io.StringIO(blob.decode("utf-8-sig")))
                if name == "data_sources":
                    for r in rows:
                        if r[0] == "NAJ2024" and len(r) == 7:
                            r[3:6] = [",".join(r[3:6])]
                    with (out / "sources.csv").open(
                        "w", newline="", encoding="utf8"
                    ) as fp:
                        csv.writer(fp).writerows([fields, *rows])
                records = tables[name] = [
                    dict(zip(fields, r, strict=True)) for r in rows
                ]
                info.update(
                    count=len(rows),
                    missing={k: sum(not r[k] for r in records) for k in fields},
                    duplicates=len(rows) - len(set(map(tuple, rows))),
                )
    points = tables["historical_distress_observations"]
    assessments = tables["historical_road_assessments"]
    if (
        sorted(candidates) != sorted(r["issue_id"] for r in points)
        or len(set(candidates)) != 16
        or len({r["assessment_id"] for r in assessments}) != 130
    ):
        raise ValueError("Cohort mismatch")
    save("inventory.json", inventory)
    save("staging.json", tables)
    return tables


def osm():
    blob = (raw / "map.json").read_bytes()
    items = json.loads(blob)["elements"]
    nodes = {i["id"]: [i["lon"], i["lat"]] for i in items if i["type"] == "node"}
    features = []
    rejected = []
    for i in items:
        if i["type"] != "way":
            continue
        tags = i.get("tags", {})
        campus = i["id"] in (345018868, 345017904)
        if not campus and "highway" not in tags:
            continue
        coords = [nodes.get(n) for n in i["nodes"]]
        if (
            None in coords
            or len(coords) < 2
            or (campus and (coords[0] != coords[-1] or len(coords) < 4))
            or tags.get("area") == "yes"
            and not campus
        ):
            rejected.append(i["id"])
            continue
        geom = (
            {"type": "Polygon", "coordinates": [coords]}
            if campus
            else {"type": "LineString", "coordinates": coords}
        )
        features.append(
            {
                "type": "Feature",
                "id": f"way/{i['id']}",
                "properties": {
                    "osm_id": i["id"],
                    "timestamp": i["timestamp"],
                    "tags": tags,
                    "nodes": i["nodes"],
                },
                "geometry": geom,
            }
        )
    save("osm.geojson", {"type": "FeatureCollection", "features": features})
    save(
        "snapshot.json",
        {
            "url": (raw / "map.url").read_text().strip(),
            "sha256": digest(blob),
            "attribution": "© OpenStreetMap contributors ODbL 1.0",
            "rejected": rejected,
            "count": len(features),
        },
    )
    return features


if __name__ == "__main__":
    intake()
    if (raw / "map.json").exists():
        print(len(osm()), "candidate ways")
