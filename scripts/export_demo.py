"""Export selected fields from the audited inputs. Never read a running DB."""
import gzip
import hashlib
import json
from pathlib import Path
import sys

def export(inputs, destination):
    def read(path):
        return json.loads((inputs / path).read_text(encoding="utf-8"))
    geo = read("processed/osm.geojson")
    table = read("processed/staging.json")
    osm = read("raw/map.metadata.json")
    meta = read("manifest.json")
    assert hashlib.sha256((inputs / "raw/map.json").read_bytes()).hexdigest() == osm["sha256"]
    assert hashlib.sha256((inputs / "raw/GeoFix_AI_Dataset_Package.zip").read_bytes()).hexdigest() == meta["original_archive_sha256"]
    tags = set("name name:ar name:en highway foot motorcar motor_vehicle vehicle access oneway oneway:foot area junction".split())
    for f in geo["features"]:
        p = f["properties"]
        p["tags"] = {k:v for k,v in p["tags"].items() if k in tags or ":conditional" in k}
    keep = set("""assessment_id issue_id road_name direction station_start_m station_end_m
                  PCI priority_index rank source_rating treatment assessment_level report_year
                  publication_year source_page source_x source_y station source_date_raw
                  category severity verification_status source_point_id source_crs_candidate""".split())
    history = {key:[{k:v for k,v in row.items() if k in keep} for row in table[key]]
               for key in ("historical_road_assessments","historical_distress_observations")}
    destination.mkdir(exist_ok=True,parents=True)
    files = {}
    for name, content in [("roads.geojson", geo), ("history.json",history)]:
        payload = json.dumps(content, ensure_ascii=False,sort_keys=True,separators=(",",":")).encode()
        (destination / (name+".gz")).write_bytes(gzip.compress(payload,mtime=0))
        files[name] = hashlib.sha256(payload).hexdigest()
    (destination / "index.json").write_text(json.dumps(dict(files=files,osm=osm,
        history_version=meta["original_archive_sha256"]),indent=2)+"\n",encoding="utf8")

if __name__=="__main__":
    export(Path(sys.argv[1]),Path("data/demo"))
