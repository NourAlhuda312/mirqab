"""Build from reviewed way segments. Shared OSM node IDs alone define junctions."""

from psycopg.types.json import Jsonb


def build(c, dataset, version, reviewer, segments):
    """Caller supplies a transaction and explicit per-mode access evidence."""
    c.execute(
        "insert into geofix.network_review values(%s,%s,%s,now())",
        (version, dataset, reviewer),
    )
    seen = set()
    for edge_id, item in enumerate(
        sorted(segments, key=lambda x: (x["asset"], x["index"], x["mode"])), 1
    ):
        asset, index, mode = item["asset"], item["index"], item["mode"]
        key = asset, index, mode
        if (
            key in seen
            or index < 0
            or not item["evidence"].strip()
            or item["direction"] not in ("forward", "reverse", "both")
        ):
            raise ValueError("Missing or conflicting segment review")
        seen.add(key)
        row = c.execute(
            """select raw_payload->'nodes'->>%s::int,raw_payload->'nodes'->>%s::int,
        ST_PointN(geom,%s),ST_PointN(geom,%s)
        from geofix.asset where asset_id=%s and dataset_id=%s and geometry_state='verified'
        and osm_type='way' and GeometryType(geom)='LINESTRING'""",
            (index, index + 1, index + 1, index + 2, asset, dataset),
        ).fetchone()
        if not row or None in row or row[0] == row[1]:
            raise ValueError("Unreviewed or missing geometry")
        src, dst, p, q = row
        for vertex, point in ((src, p), (dst, q)):
            result = c.execute(
                """insert into geofix.network_vertex as v values(%s,%s,%s,%s)
            on conflict(network_version,vertex_id) do update set geom=excluded.geom
            where ST_Equals(v.geom,excluded.geom)""",
                (version, vertex, dataset, point),
            )
            if not result.rowcount:
                raise ValueError("Inconsistent junction coordinates")
        c.execute(
            """insert into geofix.network_edge
        select %s,%s,%s,%s,%s,%s,case when %s then length else -1 end,
        case when %s then length else -1 end,geom,%s
        from (select geom,ST_Length(geom::geography) length from
        (select ST_MakeLine(%s::geometry,%s::geometry) geom) segment) measured""",
            (
                version,
                edge_id,
                asset,
                src,
                dst,
                mode,
                item["direction"] != "reverse",
                item["direction"] != "forward",
                Jsonb({"allowed": True, "review": item}),
                p,
                q,
            ),
        )
    if not seen:
        raise ValueError("Empty graph")
