from shared.domain import DomainError, collection, feature


def route(c, a, dataset):
    v = a["network_version"]
    start, end = a["start_vertex_id"], a["end_vertex_id"]
    if max(start, end) > 2**63 - 1:
        raise DomainError("INVALID_ARGUMENT", "Vertex out of range")
    rows = c.execute(
        """select vertex_id from geofix.network_vertex where network_version=%s
        and dataset_id=%s and vertex_id in (%s,%s)""",
        (v, dataset, start, end),
    ).fetchall()
    if len(rows) != len({start, end}):
        raise DomainError()
    if start == end:
        return "completed", {
            "vertex_ids": [start],
            "edge_ids": [],
            "total_cost_m": 0,
            "features": collection(),
        }
    # format(%L) quotes literals in the inner SQL executed by pgRouting.
    rows = c.execute(
        """select p.seq,p.node,p.edge,p.cost,e.asset_id,
        ST_AsGeoJSON(case when p.node=e.source_vertex then e.geom else ST_Reverse(e.geom) end)::json geom
        from pgr_dijkstra(format(
        'select e.edge_id as id,e.source_vertex as source,e.target_vertex as target,
        e.cost_m as cost,e.reverse_cost_m as reverse_cost from geofix.network_edge e
        join geofix.asset a using(asset_id) where network_version=%%L and mode=%%L
        and a.dataset_id=%%L and a.geometry_state=''verified''
        and access_evidence->>''allowed''=''true''',%s::text,%s::text,%s::text),
        %s::bigint,%s::bigint,true) p left join geofix.network_edge e
        on e.network_version=%s and e.edge_id=p.edge order by p.seq limit 502""",
        (v, a["mode"], dataset, start, end, v),
    ).fetchall()
    if len(rows) > 501:
        raise DomainError("INVALID_ARGUMENT", "Route exceeds 500 edges")
    edges = rows[:-1]
    return ("completed" if rows else "no_path"), {
        "vertex_ids": [r["node"] for r in rows],
        "edge_ids": [r["edge"] for r in edges],
        "total_cost_m": sum(r["cost"] for r in edges) if rows else None,
        "features": collection(
            feature(r["edge"], r["geom"], asset_id=r["asset_id"], cost_m=r["cost"])
            for r in edges
        ),
    }
