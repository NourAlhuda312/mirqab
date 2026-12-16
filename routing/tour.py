"""Read-only maintenance tours over an explicitly scoped pgRouting graph."""
from datetime import UTC,datetime
import math
from uuid import uuid4
from shared.domain import DomainError,collection,citation,feature,source_fields
from routing.path import route

MAX_STOPS=8
SNAP_LIMIT_M=75
WEIGHTS={'condition':.5,'exposure':.25,'accessibility':.25}

def order_stops(stops,costs,start,objective,roundtrip=False):
    """Exact directed Held–Karp path/cycle for <=8 stops; fixed start, stable ties."""
    ids=sorted(s['observation_id'] for s in stops)
    if not 2<=len(ids)<=MAX_STOPS or len(set(ids))!=len(ids) or start not in ids:
        raise DomainError('INVALID_ARGUMENT','Choose 2 to 8 distinct stops and a selected start')
    def cost(a,b):return costs.get((a,b),math.inf)
    if objective=='priority':
        scores={s['observation_id']:s['score'] for s in stops}
        result=[start]+sorted((i for i in ids if i!=start),key=lambda i:(-scores[i],i))
        path=result+([start] if roundtrip else [])
        return result if all(math.isfinite(cost(a,b)) for a,b in zip(path,path[1:])) else None
    if objective!='distance':raise DomainError('INVALID_ARGUMENT')
    remaining=[i for i in ids if i!=start];states={(0,start):(0.0,(start,))}
    for mask in range(1<<len(remaining)):
        for last in ids:
            previous=states.get((mask,last))
            if previous is None:continue
            for index,next_id in enumerate(remaining):
                bit=1<<index
                if mask&bit or not math.isfinite(cost(last,next_id)):continue
                candidate=(previous[0]+cost(last,next_id),previous[1]+(next_id,))
                key=(mask|bit,next_id)
                if key not in states or candidate<states[key]:states[key]=candidate
    full=(1<<len(remaining))-1;options=[]
    for last in remaining:
        current=states.get((full,last))
        if current:
            extra=cost(last,start) if roundtrip else 0
            if math.isfinite(extra):options.append((current[0]+extra,current[1]))
    return list(min(options)[1]) if options else None

def plan(c,a):
    dataset=c.execute("select dataset_id,version,state from geofix.dataset where version=%s and accepted_at is not null",(a['dataset_version'],)).fetchone()
    if not dataset or dataset['dataset_id']!='osm':raise DomainError('INVALID_ARGUMENT')
    scope=(dataset['dataset_id'],a['aoi_id'])
    area=c.execute("select version from geofix.study_area where dataset_id=%s and aoi_id=%s and state='reviewed'",scope).fetchone()
    if not area or not a['network_version'].startswith('osm-maintenance-v1-') or not c.execute(
        'select 1 from geofix.network_review where dataset_id=%s and network_version=%s',(dataset['dataset_id'],a['network_version'])).fetchone():raise DomainError('INVALID_ARGUMENT')
    if a['start_observation_id'] not in a['observation_ids']:raise DomainError('INVALID_ARGUMENT')
    rows=c.execute(f"""select p.observation_id,r.decision_id::text review_decision_id,
      r.latitude,r.longitude,r.condition,r.exposure,r.accessibility,
      p.payload->>'category_raw' category,p.payload->>'road_name_raw' street,
      {source_fields},p.observation_id locator,
      case when p.payload->>'verification_status'='synthetic_test_only' then 'synthetic_test_only'
        else 'reviewed_report_not_field_verified' end evidence_class
      from geofix.pending_observation p join geofix.report_review r using(observation_id)
      join geofix.source_document s on s.source_id=p.source_id
      join geofix.study_area b on b.dataset_id=%s and b.aoi_id=%s
      where p.dataset_id='field-notes' and p.observation_id=any(%s) and r.decision='approved'
      and ST_Covers(b.geom,ST_SetSRID(ST_Point(r.longitude,r.latitude),4326))
      order by p.observation_id""",(*scope,a['observation_ids'])).fetchall()
    if len(rows)!=len(a['observation_ids']):raise DomainError('INVALID_ARGUMENT','Every selected report must be approved and in the project area')
    classes={r['evidence_class'] for r in rows}
    if len(classes)>1:raise DomainError('INVALID_ARGUMENT','Synthetic test reports must be planned separately from real submissions')
    synthetic=classes=={'synthetic_test_only'}
    network_source=c.execute(f"select {source_fields},%s::text locator,'osm_mapped_attribute_not_field_verified' evidence_class from geofix.source_document s where s.source_id='OSM'",(a['network_version'],)).fetchone()
    if not network_source:raise DomainError('DATA_NOT_READY')
    stops=[];excluded=[]
    for row in rows:
        if any(row[k] is None for k in WEIGHTS):raise DomainError('INVALID_ARGUMENT')
        snap=c.execute("""with eligible as materialized (
          select source_vertex vertex_id from geofix.network_edge
          where network_version=%s and mode=%s and access_evidence->>'allowed'='true'
          union select target_vertex from geofix.network_edge
          where network_version=%s and mode=%s and access_evidence->>'allowed'='true')
          select v.vertex_id,ST_Y(v.geom) latitude,ST_X(v.geom) longitude,
          ST_Distance(v.geom::geography,ST_SetSRID(ST_Point(%s,%s),4326)::geography) distance_m
          from geofix.network_vertex v join eligible using(vertex_id)
          where v.dataset_id=%s and v.network_version=%s
          order by distance_m,v.vertex_id limit 1""",
          (a['network_version'],a['mode'],a['network_version'],a['mode'],
           row['longitude'],row['latitude'],dataset['dataset_id'],a['network_version'])).fetchone()
        if not snap or snap['distance_m']>SNAP_LIMIT_M:
            excluded.append({'observation_id':row['observation_id'],'reason':'no_nearby_network','distance_m':snap['distance_m'] if snap else None});continue
        stops.append({'observation_id':row['observation_id'],'review_decision_id':row['review_decision_id'],
          'category':row['category'] or 'Other','street':row['street'],'latitude':row['latitude'],'longitude':row['longitude'],
          'vertex_id':snap['vertex_id'],'network_latitude':snap['latitude'],'network_longitude':snap['longitude'],
          'connection_distance_m':snap['distance_m'],'score':sum(float(row[k])*w for k,w in WEIGHTS.items())})
    def finish(status,ordered=(),legs=(),features=None,distance=None):
        return dict(request_id=str(uuid4()),status=status,
          data=dict(objective=a['objective'],mode=a['mode'],return_to_start=a['return_to_start'],
            algorithm='fixed-priority-order' if a['objective']=='priority' else 'exact-directed-held-karp',
            ordered_stops=list(ordered),legs=list(legs),excluded=excluded,total_distance_m=distance,
            connection_distance_m=sum(s['connection_distance_m'] for s in stops),
            features=features or collection()),citations=[citation(r) for r in rows]+[citation(network_source)],
          warnings=(['TEST ONLY: synthetic report conditions and factors; approval is for the routing demonstration, not a field survey.'] if synthetic else [])+['OSM-derived provisional access graph; no current field access or turn-restriction certification.',
                    'Distance covers the graph only. Dashed report-to-junction connections are not verified travel paths and are excluded from the distance.'],
          provenance=dict(dataset_version=dataset['version'],method_version='maintenance-tour-v1',network_version=a['network_version'],
            aoi_version=area['version'],corpus_version=None,embedding_version=None,computed_at=datetime.now(UTC).isoformat(),cache_hit=False))
    if excluded:return finish('no_path')
    vertices=sorted({s['vertex_id'] for s in stops})
    matrix=c.execute("""select start_vid,end_vid,agg_cost from pgr_dijkstraCostMatrix(format(
        'select e.edge_id as id,e.source_vertex as source,e.target_vertex as target,
        e.cost_m as cost,e.reverse_cost_m as reverse_cost from geofix.network_edge e
        join geofix.asset x using(asset_id) where e.network_version=%%L and e.mode=%%L
        and x.dataset_id=%%L and x.geometry_state=''verified''
        and e.access_evidence->>''allowed''=''true''',%s::text,%s::text,%s::text),%s::bigint[],true)""",
        (a['network_version'],a['mode'],dataset['dataset_id'],vertices)).fetchall()
    by_vertex={(r['start_vid'],r['end_vid']):r['agg_cost'] for r in matrix}
    costs={(x['observation_id'],y['observation_id']):0.0 if x['vertex_id']==y['vertex_id'] else by_vertex.get((x['vertex_id'],y['vertex_id']),math.inf) for x in stops for y in stops}
    order=order_stops(stops,costs,a['start_observation_id'],a['objective'],a['return_to_start'])
    if not order:
        excluded.extend({'observation_id':s['observation_id'],'reason':'no_permitted_tour','distance_m':None} for s in stops)
        return finish('no_path')
    lookup={s['observation_id']:s for s in stops};sequence=order+([order[0]] if a['return_to_start'] else [])
    legs=[];features=[];distance=0.0
    for index,(left,right) in enumerate(zip(sequence,sequence[1:]),1):
        start,end=lookup[left],lookup[right]
        status,data=route(c,{'network_version':a['network_version'],'start_vertex_id':start['vertex_id'],'end_vertex_id':end['vertex_id'],'mode':a['mode']},dataset['dataset_id'])
        if status!='completed':raise DomainError('DATA_NOT_READY','Network changed during planning')
        if not math.isclose(data['total_cost_m'],costs[left,right],abs_tol=1e-5):raise DomainError('DATA_NOT_READY')
        distance+=data['total_cost_m']
        legs.append({'from_observation_id':left,'to_observation_id':right,'distance_m':data['total_cost_m']})
        for f in data['features']['features']:
            f['id']=f"leg-{index}-edge-{f['id']}";f['properties']['leg']=index;features.append(f)
    return finish('completed',[lookup[i] for i in order],legs,collection(features),distance)
