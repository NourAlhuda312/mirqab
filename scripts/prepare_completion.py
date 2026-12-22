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
        from scripts.scenario import populate
        populate(c, state)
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
