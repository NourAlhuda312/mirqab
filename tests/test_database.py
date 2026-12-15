"""Explicitly opt into an empty, disposable PostGIS database. Roll back all DDL."""

import os
from pathlib import Path
import psycopg
import pytest


@pytest.fixture
def db():
    dsn = os.getenv("MIRQAB_TEST_DSN")
    if not dsn:
        pytest.skip("Set MIRQAB_TEST_DSN on a disposable database")
    with psycopg.connect(dsn) as c:
        try:
            for file in sorted(Path("database/migrations").glob("00[12]*.sql")):
                c.execute(file.read_text())
            yield c
        finally:
            c.rollback()


def test_local_archive(db):
    if not Path("data/raw/GeoFix_AI_Dataset_Package.zip").exists():
        pytest.skip("local archive only")
    from scripts.load_snapshot import load

    load(db)
    assert db.execute("select count(*) from geofix.staging_record").fetchone() == (146,)
    assert db.execute(
        "select count(*) from geofix.observation where geom is null"
    ).fetchone() == (16,)
    assert db.execute(
        "select chainage_end_m-chainage_start_m,count(*) from geofix.historical_assessment group by 1 order by 1"
    ).fetchall() == [(30, 2), (50, 2), (100, 96), (None, 30)]
    print(
        db.execute(
            "select asset_type,count(*),bool_and(st_isvalid(geom)) from geofix.asset group by 1"
        ).fetchall()
    )
    print(
        db.execute(
            "select st_distance(st_transform(a.geom,32636),st_transform(b.geom,32636)) from geofix.asset a,geofix.asset b where a.osm_id=345017904 and b.osm_id=345018868"
        ).fetchall()
    )
