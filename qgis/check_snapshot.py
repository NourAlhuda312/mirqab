"""Run with the QGIS Python launcher from the repository root."""

from pathlib import Path
import json
from qgis.core import (
    QgsApplication,
    QgsGeometry,
    QgsCoordinateTransform,
    QgsCoordinateReferenceSystem,
    QgsProject,
    QgsFeature,
)

app = QgsApplication([], False)
app.initQgis()
transform = QgsCoordinateTransform(
    QgsCoordinateReferenceSystem("EPSG:4326"),
    QgsCoordinateReferenceSystem("EPSG:32636"),
    QgsProject.instance(),
)
from qgis.core import QgsJsonUtils

features = json.loads(Path("data/processed/osm.geojson").read_text(encoding="utf8"))[
    "features"
]
campus = []
invalid = []
for f in features:
    g = QgsJsonUtils.geometryFromGeoJson(json.dumps(f["geometry"]))
    if g.isNull() or not g.isGeosValid():
        invalid.append(f["id"])
    if f["geometry"]["type"] == "Polygon":
        g.transform(transform)
        campus.append(g)
print(len(features), invalid, len(campus), campus[0].distance(campus[1]))
app.exitQgis()
