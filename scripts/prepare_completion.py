"""Build a new private demonstration DB from real sources plus labelled simulation."""
import argparse
from collections import defaultdict, deque
from datetime import UTC,datetime
import hashlib
import json
import os
from pathlib import Path
import secrets
import shutil
import sys
from uuid import uuid4

import psycopg
from psycopg import sql
from psycopg.conninfo import make_conninfo,conninfo_to_dict
from psycopg.types.json import Jsonb

ROOT=Path(__file__).resolve().parents[1]
DATABASE='mirqab_completion_demo'


def prepare(options):
    output=options.output.resolve()
    if output.is_relative_to(ROOT) or (output/'state.private.json').exists():
        raise ValueError('Use a new private runtime directory outside Git')
    if options.review_runtime:
        previous=json.loads((options.review_runtime/'state.private.json').read_text(encoding='utf-8'))
        marker=json.loads((options.review_runtime/'owned-runtime.json').read_text(encoding='utf-8'))
        if previous['purpose']!='mirqab-first-batch-review' or previous['marker']!=marker['id']:
            raise ValueError('Only the owned disposable review cluster may be used')
    else:
        dsn=os.getenv('MIRQAB_OWNER_DSN','')
        if not dsn:
            raise ValueError('Supply MIRQAB_OWNER_DSN for a new local disposable development cluster')
        info=conninfo_to_dict(dsn)
        if info.get('host') not in ('localhost','127.0.0.1') or info.get('dbname')!='postgres':
            raise ValueError('Use a local maintenance-database owner connection')
        with psycopg.connect(dsn) as c:
            identifier=str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])
            if c.execute("select 1 from pg_roles where rolname in ('mirqab_app','mirqab_completion_app')").fetchone():
                raise ValueError('Use a fresh disposable cluster; existing Mirqab roles are preserved')
        previous={'owner_dsns':{'postgres':dsn},'system_identifier':identifier,'port':int(info.get('port',5432))}
    connection=conninfo_to_dict(previous['owner_dsns']['postgres'])
    if connection.get('host')=='localhost':
        connection['host']='127.0.0.1'
    connection['port']=str(connection.get('port',5432))
    if connection['host']!='127.0.0.1' or int(connection['port'])!=previous['port']:
        raise ValueError('Unexpected database server')
    with psycopg.connect(previous['owner_dsns']['postgres'],autocommit=True) as c:
        if str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])!=previous['system_identifier']:
            raise ValueError('Cluster identity changed')
        if c.execute('select 1 from pg_database where datname=%s',(DATABASE,)).fetchone():
            raise ValueError('Completion database already exists; refusing overwrite')
        command='CREATE DATABASE {} TEMPLATE mirqab_review_template' if options.review_runtime else 'CREATE DATABASE {}'
        c.execute(sql.SQL(command).format(sql.Identifier(DATABASE)))
    owner=make_conninfo(**{**connection,'dbname':DATABASE})
    password=secrets.token_urlsafe(32)
    app=make_conninfo(**{**connection,'dbname':DATABASE,'user':'mirqab_completion_app','password':password})
    output.mkdir(parents=True,exist_ok=True)
    state={'purpose':'mirqab-completion-demo','marker':str(uuid4()),'runtime':str(output),
           'system_identifier':previous['system_identifier'],'owner_dsn':owner,'app_dsn':app,
           'archive_sha256':hashlib.sha256(options.archive.read_bytes()).hexdigest(),
           'chat_mode':'local_tools','rag_mode':'lexical','database':DATABASE}
    # Keep credentials for recovery if an explicit preparation step fails later.
    (output/'state.private.json').write_text(json.dumps(state,indent=2),encoding='utf-8')
    (output/'owned-runtime.json').write_text(json.dumps({k:state[k] for k in ('purpose','marker','runtime','system_identifier')}),encoding='utf-8')
    inputs=output/'inputs'
    (inputs/'data/raw').mkdir(parents=True)
    (inputs/'data/processed').mkdir()
    shutil.copy2(options.archive,inputs/'data/raw/GeoFix_AI_Dataset_Package.zip')
    shutil.copy2(ROOT/'data/manifest.json',inputs/'data/manifest.json')
    for name in ('map.json','map.url','map.metadata.json'):
        shutil.copy2(options.osm_directory/name,inputs/'data/raw'/name)
    os.chdir(inputs)
    from scripts.load_snapshot import load
    from routing.build import build
    with psycopg.connect(owner) as c:
        if not options.review_runtime:
            c.execute('CREATE EXTENSION postgis')
            c.execute('CREATE EXTENSION pgrouting')
            for name in ('001_core.sql','002_review.sql'):
                c.execute((ROOT/'database/migrations'/name).read_text(encoding='utf-8'))
        c.execute((ROOT/'database/migrations/004_completion.sql').read_text(encoding='utf-8'))
        c.execute((ROOT/'database/migrations/005_report_review.sql').read_text(encoding='utf-8'))
        if c.execute("select 1 from pg_available_extensions where name='vector'").fetchone():
            c.execute('CREATE EXTENSION vector')
            c.execute((ROOT/'database/migrations/003_vector.sql').read_text(encoding='utf-8'))
        load(c)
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
                  (datetime.now(UTC).year,Jsonb({'evidence':'synthetic_test_only','seed':41,'parent_osm_version':osm})))
        c.execute("insert into geofix.study_area values('simulation-reference-extent','simulation',%s,'reviewed',%s,%s)",
                  (area_version,Jsonb({'label':'Simulation extent on OSM geometry','review_type':'automated_simulation_only'}),envelope))
        rows=c.execute("""select asset_id,raw_payload from geofix.asset x where dataset_id='osm' and asset_type='road'
          and GeometryType(geom)='LINESTRING' and ST_NPoints(geom)>1
          and ST_Intersects(geom,%s) order by asset_id""",(envelope,)).fetchall()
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
    with psycopg.connect(previous['owner_dsns']['postgres'],autocommit=True) as c:
        c.execute(sql.SQL('CREATE ROLE mirqab_completion_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD {}').format(sql.Literal(password)))
        c.execute('GRANT mirqab_app TO mirqab_completion_app')
        c.execute('REVOKE CONNECT ON DATABASE mirqab_completion_demo FROM PUBLIC')
        c.execute('GRANT CONNECT ON DATABASE mirqab_completion_demo TO mirqab_completion_app')
    (output/'state.private.json').write_text(json.dumps(state,indent=2),encoding='utf-8')
    (output/'state.json').write_text(json.dumps({k:v for k,v in state.items() if not k.endswith('dsn')},indent=2),encoding='utf-8')
    print(json.dumps({'runtime':str(output),'database':DATABASE,'counts':state['counts'],
                      'simulation':'Explicit synthetic conditions on real OSM geometry','chat':'Offline MCP tools; Groq not active','rag':'PostgreSQL full-text fallback; vector runtime not active'},indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--review-runtime',type=Path)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--archive',type=Path,required=True)
    parser.add_argument('--osm-directory',type=Path,required=True)
    prepare(parser.parse_args())
