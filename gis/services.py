import math

from shared.domain import DomainError, citation, collection, feature, source_fields


def rank(rows, weights):
    if not math.isclose(sum(weights.values()), 1, rel_tol=0, abs_tol=1e-9):
        raise DomainError("INVALID_ARGUMENT", "Weights must sum to one")
    items = []
    excluded = []
    for r in rows:
        if any(w and r[k] is None for k, w in weights.items()):
            excluded.append(r["evidence_id"])
            continue
        parts = {k: float(r[k]) * w for k, w in weights.items() if w}
        items.append(
            {
                "asset_id": r["asset_id"],
                "score": sum(parts.values()),
                "components": parts,
                "evidence_ids": [r["evidence_id"]],
            }
        )
    items.sort(key=lambda r: (-r["score"], r["asset_id"]))
    for n, r in enumerate(items, 1):
        r["rank"] = n
    return items, excluded


def spatial(c, op, a, dataset):
    scope = (dataset, a["aoi_id"])
    warnings = []
    if op == "rank_maintenance":
        if a["method_version"] != "weighted-v1":
            raise DomainError("INVALID_ARGUMENT", "Unsupported method")
        rows = c.execute(
            f"""select r.*, {source_fields},case when cohort in ('verified_current','synthetic_test_only') then cohort else 'historical_documented_unmatched' end evidence_class,
        ST_AsGeoJSON(x.geom)::json geom from geofix.screening r join geofix.asset x using(dataset_id,asset_id)
        join geofix.study_area b on b.dataset_id=r.dataset_id join geofix.source_document s on s.source_id=r.source_id
        where r.dataset_id=%s and b.aoi_id=%s and cohort=%s and x.geometry_state='verified'
        and ST_Intersects(b.geom,x.geom) order by r.asset_id limit 1001""",
            (*scope, a["cohort"]),
        ).fetchall()
        if len(rows) > 1000:
            raise DomainError("INVALID_ARGUMENT", "Narrow the AOI")
        items, excluded = rank(rows, a["weights"])
        if excluded:
            warnings.append("Missing positively weighted factors")
        items = items[: a["limit"]]
        selected = {i["asset_id"] for i in items}
        rows = [r for r in rows if r["asset_id"] in selected]
        data = {
            "ranked_items": items,
            "excluded_record_ids": excluded,
            "features": collection(feature(r["asset_id"], r["geom"]) for r in rows),
        }
    else:
        if op == "search_assets":
            rows = c.execute(
                f"""select asset_id id,ST_AsGeoJSON(x.geom)::json geom,
            json_build_object('name',name_raw,'type',asset_type) props,{source_fields},
            asset_id locator,case when d.state='simulation' then 'synthetic_test_only' else 'osm_mapped_attribute_not_field_verified' end evidence_class
            from geofix.asset x join geofix.study_area b using(dataset_id) join geofix.source_document s using(source_id)
            join geofix.dataset d on d.dataset_id=x.dataset_id
            where x.dataset_id=%s and b.aoi_id=%s and x.geometry_state='verified'
            and ST_Intersects(b.geom,x.geom) order by asset_id limit %s""",
                (*scope, a["limit"] + 1),
            ).fetchall()
            if len(rows) > a["limit"]:
                warnings.append(
                    "Partial search result: additional matching assets were omitted by the limit. "
                    "Loading further pages is not available yet."
                )
                rows = rows[: a["limit"]]
        else:
            anchor = c.execute(
                """select observation_id from geofix.observation x join geofix.study_area b using(dataset_id)
            where x.dataset_id=%s and b.aoi_id=%s and x.observation_id=%s and x.georeference_status='verified'
            and (x.verification_status='verified_current' or (x.verification_status='synthetic_test_only' and exists(select 1 from geofix.dataset d where d.dataset_id=x.dataset_id and d.state='simulation'))) and ST_Covers(b.geom,x.geom)""",
                (*scope, a["observation_id"]),
            ).fetchone()
            if not anchor:
                raise DomainError()
            rows = c.execute(
                f"""select x.observation_id id,ST_AsGeoJSON(x.geom)::json geom,
            json_build_object('category',x.category_raw,'distance_m',ST_Distance(x.geom::geography,p.geom::geography)) props,
            {source_fields},x.source_locator locator,x.verification_status evidence_class
            from geofix.observation x join geofix.study_area b using(dataset_id)
            join geofix.observation p on p.dataset_id=x.dataset_id join geofix.source_document s on s.source_id=x.source_id
            where x.dataset_id=%s and b.aoi_id=%s and p.observation_id=%s and x.observation_id<>p.observation_id
            and x.georeference_status='verified' and (x.verification_status='verified_current' or (x.verification_status='synthetic_test_only' and exists(select 1 from geofix.dataset d where d.dataset_id=x.dataset_id and d.state='simulation')))
            and ST_Covers(b.geom,x.geom) and ST_DWithin(x.geom::geography,p.geom::geography,%s)
            order by ST_Distance(x.geom::geography,p.geom::geography),x.observation_id limit 200""",
                (*scope, a["observation_id"], a["radius_m"]),
            ).fetchall()
        if a["include_historical"]:
            warnings.append(
                "Unmatched historical records have no reviewed AOI membership and are excluded."
            )
        data = {
            "features": collection(
                feature(r["id"], r["geom"], **r["props"]) for r in rows
            ),
            "unlocated_record_ids": [],
            "next_cursor": None,
        }
    return (
        ("completed" if rows else "insufficient_evidence"),
        data,
        [citation(r) for r in rows],
        warnings,
    )
