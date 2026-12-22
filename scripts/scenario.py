"""Shared transformation from loaded assets to review areas and simulation."""
import hashlib
import json
from collections import defaultdict, deque

from psycopg import sql
from psycopg.types.json import Jsonb
from routing.build import build
from routing.profile import modes


def populate(c, state):
    osm=c.execute("select version from geofix.dataset where dataset_id='osm'").fetchone()[0]
    # Real OSM shapes remain mapped attributes, never field-condition evidence.
    c.execute("update geofix.asset set geometry_state='verified' where dataset_id='osm'")
    c.execute("update geofix.dataset set accepted_at=now(),accepted_by='automated-source-integrity-only' where dataset_id in ('osm','history')")
    envelope=c.execute("""select ST_Multi(ST_ConvexHull(ST_Collect(ST_Transform(ST_Buffer(ST_Transform(geom,32636),150),4326))))
      from geofix.asset where dataset_id='osm' and osm_id in (345017904,345018868) and asset_type='campus'""").fetchone()[0]
    if envelope is None:
        raise ValueError('Expected campus polygons missing; study extent cannot be invented')
    area_version=hashlib.sha256((osm+':campus-convex-hull-buffer-150m-v1').encode()).hexdigest()
    for dataset in ('osm','history'):
        c.execute("insert into geofix.study_area values(%s,%s,%s,'reviewed',%s,%s)",
                  (dataset+'-reference-extent',dataset,area_version,
                   Jsonb({'label':'OSM campus reference extent · derived, not field surveyed',
                          'review_type':'automated_geometry_only','buffer_m':150,'projection':'EPSG:32636',
                          'historical_observation_membership':'not_established'}),envelope))
    version=hashlib.sha256((osm+':simulation-v1-seed-41').encode()).hexdigest()
    c.execute("insert into geofix.dataset values('simulation',%s,'SIMULATION on real OSM geometry','simulation',%s,0,now(),'automated-simulation-v1')",(version,version))
    c.execute("insert into geofix.source_document(source_id,title,source_kind,license_status,publication_year,date_metadata) values('SIMULATION','Synthetic maintenance scenario; no field survey','field','Project simulation',%s,%s)",
              (2026,Jsonb({'evidence':'synthetic_test_only','seed':41,'parent_osm_version':osm})))
    c.execute("insert into geofix.study_area values('simulation-reference-extent','simulation',%s,'reviewed',%s,%s)",
              (area_version,Jsonb({'label':'Simulation extent on OSM geometry','review_type':'automated_simulation_only'}),envelope))
    rows=c.execute("""select asset_id,raw_payload from geofix.asset x where dataset_id='osm' and asset_type='road'
      and GeometryType(geom)='LINESTRING' and ST_NPoints(geom)>1
      and ST_Intersects(geom,%s) order by asset_id collate "C" """,(envelope,)).fetchall()
    by_node=defaultdict(list); lookup=dict(rows)
    for asset,payload in rows:
        for node in payload['nodes']:
            by_node[node].append(asset)
    # Breadth-first selection keeps the simulated segment graph connected.
    start=max(rows,key=lambda row:len(row[1]['nodes']))[0]
    queue=deque([start]); selected=[]; seen=set()
    while queue and len(selected)<18:
        asset=queue.popleft()
        if asset in seen:
            continue
        seen.add(asset); selected.append(asset)
        for node in lookup[asset]['nodes']:
            queue.extend(sorted(by_node[node]))
    segments=[]
    for n,asset in enumerate(selected,1):
        simulated='SIM_'+asset
        c.execute("""insert into geofix.asset select %s,'simulation',source_id,asset_type,osm_type,osm_id,name_raw,
          geometry_state,geom,raw_payload from geofix.asset where asset_id=%s""",(simulated,asset))
        c.execute("""insert into geofix.observation(observation_id,dataset_id,source_id,asset_id,source_locator,category_raw,severity,
          source_station_raw,source_direction_raw,latitude,longitude,georeference_status,verification_status,date_precision,raw_payload)
          select %s,'simulation','SIMULATION',asset_id,%s,%s,%s,'SIMULATED POINT','SIMULATED DIRECTION',
          ST_Y(ST_LineInterpolatePoint(geom,0.5)),ST_X(ST_LineInterpolatePoint(geom,0.5)),
          'verified','synthetic_test_only','unknown',%s from geofix.asset where asset_id=%s""",
          (f'SIM_OBS_{n:03}',f'simulation-v1 record {n}',('Pothole','Cracking','Uneven paving')[n%3],
           ('low','medium','high')[n%3],Jsonb({'synthetic_test_only':True,'seed':41,'no_field_survey':True}),simulated))
        c.execute("insert into geofix.screening values('simulation',%s,%s,'SIMULATION',%s,'synthetic_test_only',%s,%s,%s,'automated-simulation-v1')",
                  (simulated,f'SIM_OBS_{n:03}',f'simulation-v1 record {n}',(n%7+1)/8,(n%5+1)/6,(n%3+1)/4))
        for index in range(len(lookup[asset]['nodes'])-1):
            for mode in ('pedestrian','vehicle'):
                segments.append({'asset':simulated,'index':index,'mode':mode,'direction':'both',
                                 'evidence':'SIMULATION ONLY: bidirectional access assumed; not field verified'})
    network='simulation-network-'+version[:12]
    build(c,'simulation',network,'automated-simulation-v1',segments)
    c.execute("update geofix.dataset set record_count=%s where dataset_id='simulation'",(2*len(selected),))
    c.execute("insert into geofix.dataset values('field-notes','field-notes-v1','Unreviewed user submissions','provisional',null,0,null,null)")
    c.execute("insert into geofix.source_document(source_id,title,source_kind,license_status,date_metadata) values('FIELD-NOTES','User-submitted notes; pending review','field','User submissions',%s)",(Jsonb({'review_status':'unreviewed','no_existing_field_survey':True}),))
    c.execute("insert into geofix.dataset_source values('field-notes','FIELD-NOTES','Registered submission channel; no field records collected')")
    corpus='historical-package-'+state['archive_sha256'][:16]
    for source,locator,payload in c.execute("select source_id,source_locator,raw_payload from geofix.staging_record where dataset_id='history' order by staging_id").fetchall():
        text='Historical source record; not current conditions. '+json.dumps(payload,ensure_ascii=False,sort_keys=True)
        digest=hashlib.sha256(text.encode()).hexdigest()
        identity=hashlib.sha256((source+locator+digest).encode()).hexdigest()
        c.execute("insert into geofix.document_passage(passage_id,dataset_id,source_id,locator,evidence_class,text_content,content_hash,corpus_version) values(%s,'history',%s,%s,'historical_documented_unmatched',%s,%s,%s)",
                  (identity,source,locator,text,digest,corpus))
    state.update(osm_version=osm,simulation_version=version,network_version=network,corpus_version=corpus,
                 corpus_dataset=state['archive_sha256'])
    state['counts']={table:c.execute(sql.SQL('select count(*) from geofix.{}').format(sql.Identifier(table))).fetchone()[0]
                     for table in ('dataset','asset','observation','study_area','network_edge','network_vertex','document_passage')}


def add_maintenance_network(c):
    version=c.execute("select version from geofix.dataset where dataset_id='osm'").fetchone()[0]
    network='osm-maintenance-v1-'+hashlib.sha256((version+':conservative-profile-v1').encode()).hexdigest()[:16]
    if not c.execute('select 1 from geofix.network_review where network_version=%s',(network,)).fetchone():
        rows=c.execute("select asset_id,raw_payload,ST_NPoints(geom) from geofix.asset where dataset_id='osm' and asset_type in ('road','sidewalk') and geometry_state='verified' and GeometryType(geom)='LINESTRING' order by asset_id").fetchall()
        segments=[]
        for asset,payload,npoints in rows:
            if len(payload.get('nodes',[]))!=npoints:raise ValueError('OSM node/geometry mismatch')
            for mode,direction in modes(payload.get('tags',{})):
                for index in range(npoints-1):
                    if payload['nodes'][index]==payload['nodes'][index+1]:continue
                    segments.append(dict(asset=asset,index=index,mode=mode,direction=direction,
                        evidence='OSM tags conservative profile v1; missing access is assumed nominally permitted; turn restrictions/field closures not certified'))
        build(c,'osm',network,'automated-OSM-tag-profile-not-field-verification',segments)
    counts=c.execute('select count(*),count(distinct asset_id) from geofix.network_edge where network_version=%s',(network,)).fetchone()
    if counts[0] == 0:
        raise ValueError("No maintenance edges")
    return network
