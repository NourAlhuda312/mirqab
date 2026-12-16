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
            for file in sorted(Path("database/migrations").glob("*.sql")):
                if file.name=='003_vector.sql':
                    continue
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


def test_services(db):
    import json

    from psycopg.rows import dict_row

    from ai_engine.cache import lookup, store
    from backend.app.adapter import Services
    from shared.domain import DomainError
    from shared.validation import validate

    db.execute("""
    insert into geofix.dataset values('test','v','Test','verified_current',null,1,now(),'fixture');
    insert into geofix.source_document values('s','fixture',null,null,'field','synthetic');
    insert into geofix.study_area values('a','test','a1','reviewed','{}',ST_Multi(ST_MakeEnvelope(0,0,1,1,4326)));
    insert into geofix.asset values('x','test','s','road','way',1,'test','verified',ST_GeomFromText('LINESTRING(0 0,0.001 0)',4326),'{}');
    insert into geofix.network_review values('n','test','fixture',now());
    insert into geofix.network_vertex select 'n',i,'test',ST_SetSRID(ST_Point((i-1)*0.001,0),4326) from generate_series(1,4) i;
    insert into geofix.network_edge select 'n',i,'x',i,i+1,'vehicle',111.319,-1,ST_MakeLine(a.geom,b.geom),
      jsonb_build_object('allowed',i=1) from generate_series(1,2) i join geofix.network_vertex a on a.vertex_id=i join geofix.network_vertex b on b.vertex_id=i+1;
    insert into geofix.screening values('test','x','ev','s','row 1','verified_current',0.5,0.2,0.3,'fixture');
    insert into geofix.observation(observation_id,dataset_id,source_id,asset_id,source_locator,
    latitude,longitude,georeference_status,verification_status,observation_date,date_precision,reviewer,reviewed_at,raw_payload)
    select 'obs'||i,'test','s','x','fixture',0,i*0.001,'verified','verified_current',current_date,'day','fixture',now(),'{}' from generate_series(0,2) i;
    update geofix.asset set raw_payload='{"nodes":[11,12]}';
    """)
    from routing.build import build

    build(
        db,
        "test",
        "n2",
        "fixture",
        [
            {
                "asset": "x",
                "index": 0,
                "mode": "vehicle",
                "direction": "both",
                "evidence": "fixture",
            }
        ],
    )
    db.execute("set local role mirqab_app")
    db.row_factory = dict_row
    svc = Services("")
    a = json.loads(Path("tests/fixtures/requests.json").read_text(encoding="utf8"))
    obs = dict(a["create_observation"], dataset_id="test", source_id="s")
    assert svc.dispatch(db, "create_observation", obs)["state"] == "pending_review"
    assert svc.dispatch(db, "list_datasets", {})["datasets"][0]["record_count"] == 1
    nearby = dict(
        a["find_nearby_issues"],
        dataset_version="v",
        aoi_id="a",
        observation_id="obs0",
        radius_m=120,
    )
    matches = svc.dispatch(db, "find_nearby_issues", nearby)
    validate("SearchResult", matches)
    assert [r["id"] for r in matches["data"]["features"]["features"]] == ["obs1"]
    reverse = dict(
        a["compute_route"],
        dataset_version="v",
        network_version="n2",
        mode="vehicle",
        start_vertex_id=12,
        end_vertex_id=11,
    )
    measured = svc.dispatch(db, "compute_route", reverse)["data"]
    assert measured["total_cost_m"] == pytest.approx(111.319, abs=0.01)
    assert measured["features"]["features"][0]["geometry"]["coordinates"][0] == [
        0.001,
        0,
    ]
    for op, model in [
        ("search_assets", "SearchResult"),
        ("rank_maintenance", "PriorityResult"),
    ]:
        args = dict(a[op], dataset_version="v", aoi_id="a")
        if op == "rank_maintenance":
            args["method_version"] = "weighted-v1"
        result = svc.dispatch(db, op, args)
        validate(model, result)
        assert result["status"] == "completed"

    def path(start, end):
        args = dict(
            a["compute_route"],
            dataset_version="v",
            network_version="n",
            mode="vehicle",
            start_vertex_id=start,
            end_vertex_id=end,
        )
        result = svc.dispatch(db, "compute_route", args)
        validate("RouteResult", result)
        return result

    assert path(1, 2)["data"]["edge_ids"] == [1]
    assert (
        path(2, 1)["status"]
        == path(1, 3)["status"]
        == path(1, 4)["status"]
        == "no_path"
    )
    assert path(1, 1)["data"]["total_cost_m"] == 0
    with pytest.raises(DomainError):
        path(5, 5)
    context = {"dataset": "test", "arguments": {"aoi_id": "a"}, "access": "local"}
    assert lookup(db, context) is None
    store(db, context, {"status": "insufficient_evidence"})
    assert lookup(db, context) is None
    store(db, context, result)
    assert lookup(db, context)["provenance"]["cache_hit"]
    assert lookup(db, dict(context, access="other")) is None
    db.execute(
        "update geofix.answer_cache set created_at=now()-interval '2 hours',expires_at=now()-interval '1 hour'"
    )
    assert lookup(db, context) is None
