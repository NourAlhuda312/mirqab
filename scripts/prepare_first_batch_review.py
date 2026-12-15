"""Prepare only a new, owned loopback cluster for a pinned integration review."""
import argparse
import hashlib
import importlib
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import sys
import uuid
import zipfile

import psycopg
from psycopg import sql
from psycopg.conninfo import make_conninfo

arguments=argparse.ArgumentParser(description='Prepare a new private first-batch integration cluster')
arguments.add_argument('--runtime',type=Path,required=True)
arguments.add_argument('--pg-bin',type=Path,required=True)
arguments.add_argument('--archive',type=Path,required=True)
options=arguments.parse_args()
RUNTIME=options.runtime.resolve()
NOOR=Path(__file__).resolve().parents[1]
PG=options.pg_bin.resolve()
SOURCE_ARCHIVE=options.archive.resolve()
BADRI_COMMIT = '0989bae178af36cdacc114a309654948ef4cd3f4'
NOOR_COMMIT = '7389f3f0f81e6a68f9bd5ec338e6c28daede62d8'
SOURCE_SHA = '67344a8b2dd0200cb4027ee333c071b42d46ce71e3ef36e24e6f484dab1995ef'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def native(arguments, log):
    with log.open('ab') as stream:
        subprocess.run([str(x) for x in arguments], check=True, stdout=stream, stderr=subprocess.STDOUT,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)

def main():
    if RUNTIME.is_relative_to(NOOR) or RUNTIME==Path(RUNTIME.anchor):
        raise RuntimeError('Runtime must be a dedicated directory outside the Git checkout')
    RUNTIME.mkdir(parents=True,exist_ok=True)
    if (RUNTIME/'state.json').exists() or (RUNTIME/'pgdata').exists():
        raise RuntimeError('Refusing to initialize over an existing runtime/cluster')
    if digest(SOURCE_ARCHIVE) != SOURCE_SHA:
        raise RuntimeError('Source ZIP does not match the pinned manifest')
    subprocess.run(['git','archive','--format=zip','--output='+str(RUNTIME/'badri-0989bae.zip'),BADRI_COMMIT],cwd=NOOR,check=True)
    snapshot=RUNTIME/'badri-source'
    snapshot.mkdir()
    with zipfile.ZipFile(RUNTIME/'badri-0989bae.zip') as archive:
        for name in archive.namelist():
            dest=(snapshot/name).resolve()
            if not dest.is_relative_to(snapshot.resolve()):
                raise RuntimeError('Unsafe source archive path')
        archive.extractall(snapshot)
    contracts=['backend/app/services.py','shared/validation.py','backend/app/schema/definitions.json',
        'backend/app/schema/operations.json','backend/app/schema/openapi.json','backend/app/schema/tools.json']
    for name in contracts:
        if (NOOR/name).read_text(encoding='utf-8') != (snapshot/name).read_text(encoding='utf-8'):
            raise RuntimeError(f'Contract mismatch: {name}')
    files={str(path.relative_to(snapshot)).replace('\\','/'):digest(path) for path in snapshot.rglob('*') if path.is_file()}
    (RUNTIME/'snapshot-hashes.json').write_text(json.dumps(files,indent=2)+'\n',encoding='utf-8')
    inputs=RUNTIME/'inputs'
    (inputs/'data/raw').mkdir(parents=True)
    (inputs/'data/processed').mkdir()
    shutil.copy2(SOURCE_ARCHIVE,inputs/'data/raw/GeoFix_AI_Dataset_Package.zip')
    shutil.copy2(NOOR/'data/manifest.json',inputs/'data/manifest.json')
    owner='mirqab_review_owner'
    password=secrets.token_urlsafe(30)
    reader_password=secrets.token_urlsafe(30)
    writer_password=secrets.token_urlsafe(30)
    pwfile=RUNTIME/'init-password.private'
    pwfile.write_text(password+'\n',encoding='utf-8')
    marker=str(uuid.uuid4())
    (RUNTIME/'owned-runtime.json').write_text(json.dumps({'purpose':'mirqab-first-batch-review','id':marker}),encoding='utf-8')
    with socket.socket() as probe:
        probe.bind(('127.0.0.1',0));port=probe.getsockname()[1]
    native([PG/'initdb.exe','-D',RUNTIME/'pgdata','-U',owner,'--pwfile',pwfile,
        '--encoding=UTF8','--no-locale','--auth-host=scram-sha-256','--auth-local=scram-sha-256'],RUNTIME/'initdb.log')
    pwfile.unlink()
    native([PG/'pg_ctl.exe','-D',RUNTIME/'pgdata','-l',RUNTIME/'postgres.log','-o',
        f'-h 127.0.0.1 -p {port} -c max_connections=20 -c shared_buffers=32MB','-w','start'],RUNTIME/'pg_ctl.log')
    connection={'host':'127.0.0.1','port':port,'user':owner,'password':password,'connect_timeout':4}
    def owner_dsn(database): return make_conninfo(dbname=database,**connection)
    state={'purpose':'mirqab-first-batch-review','marker':marker,'runtime':str(RUNTIME),'pg_bin':str(PG),
        'badri_root':str(snapshot),'noor_root':str(NOOR),'badri_commit':BADRI_COMMIT,'noor_commit':NOOR_COMMIT,
        'source_sha256':SOURCE_SHA,'port':port,'owner_dsns':{},'app_dsns':{}}
    # Keep recovery credentials locally if a later migration or import check fails.
    state['owner_dsns']['postgres']=owner_dsn('postgres')
    (RUNTIME/'state.private.json').write_text(json.dumps(state,indent=2),encoding='utf-8')
    with psycopg.connect(owner_dsn('postgres'),autocommit=True) as c:
        state['system_identifier']=str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])
        c.execute('CREATE DATABASE mirqab_review_template')
    with psycopg.connect(owner_dsn('mirqab_review_template')) as c:
        c.execute('CREATE EXTENSION postgis')
        c.execute('CREATE EXTENSION pgrouting')
        for name in ['001_core.sql','002_review.sql']:
            c.execute((snapshot/'database/migrations'/name).read_text(encoding='utf-8'))
        c.execute('REVOKE CREATE ON SCHEMA public FROM PUBLIC')
        state['versions']={'postgres':c.execute('show server_version').fetchone()[0],
            'postgis':c.execute('select postgis_lib_version()').fetchone()[0],
            'pgrouting':c.execute('select pgr_version()').fetchone()[0]}
    with psycopg.connect(owner_dsn('postgres'),autocommit=True) as c:
        for db in ['mirqab_catalog_review','mirqab_contract_tests']:
            c.execute(sql.SQL('CREATE DATABASE {} TEMPLATE mirqab_review_template').format(sql.Identifier(db)))
        for role, secret in [('mirqab_catalog_reader',reader_password),('mirqab_contract_app',writer_password)]:
            c.execute(sql.SQL('CREATE ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD {}').format(sql.Identifier(role),sql.Literal(secret)))
        c.execute('GRANT mirqab_app TO mirqab_contract_app')
        for database in ['mirqab_review_template','mirqab_catalog_review','mirqab_contract_tests']:
            c.execute(sql.SQL('REVOKE CONNECT ON DATABASE {} FROM PUBLIC').format(sql.Identifier(database)))
        c.execute('GRANT CONNECT ON DATABASE mirqab_catalog_review TO mirqab_catalog_reader')
        c.execute('GRANT CONNECT ON DATABASE mirqab_contract_tests TO mirqab_contract_app')
        c.execute('ALTER ROLE mirqab_catalog_reader SET default_transaction_read_only = on')
    with psycopg.connect(owner_dsn('mirqab_catalog_review')) as c:
        c.execute('GRANT USAGE ON SCHEMA geofix TO mirqab_catalog_reader')
        c.execute('GRANT SELECT ON geofix.dataset,geofix.asset,geofix.observation TO mirqab_catalog_reader')
        c.execute('GRANT SELECT(dataset_id,source_id) ON geofix.staging_record TO mirqab_catalog_reader')
    for db in ['mirqab_catalog_review','mirqab_contract_tests']:
        state['owner_dsns'][db]=owner_dsn(db)
    state['app_dsns']['catalog']=make_conninfo(dbname='mirqab_catalog_review',host='127.0.0.1',port=port,user='mirqab_catalog_reader',password=reader_password,connect_timeout=4)
    state['app_dsns']['contracts']=make_conninfo(dbname='mirqab_contract_tests',host='127.0.0.1',port=port,user='mirqab_contract_app',password=writer_password,connect_timeout=4)
    (RUNTIME/'state.private.json').write_text(json.dumps(state,indent=2),encoding='utf-8')
    # Import the unmodified pinned implementation from a separate input working directory.
    os.chdir(inputs);sys.path.insert(0,str(snapshot))
    loader=importlib.import_module('scripts.load_snapshot')
    with psycopg.connect(owner_dsn('mirqab_catalog_review')) as c:
        loader.load(c)
    with psycopg.connect(owner_dsn('mirqab_catalog_review')) as c:
        state['counts']={table:c.execute(sql.SQL('select count(*) from geofix.{}').format(sql.Identifier(table))).fetchone()[0]
            for table in ['dataset','source_document','staging_record','historical_assessment','observation','asset','study_area','pending_observation']}
        assert state['counts']['staging_record']==146 and state['counts']['historical_assessment']==130 and state['counts']['observation']==16
        assert c.execute('select count(*) from geofix.observation where geom is not null').fetchone()[0]==0
        assert c.execute('select count(*) from geofix.dataset where accepted_at is not null').fetchone()[0]==0
    (RUNTIME/'state.private.json').write_text(json.dumps(state,indent=2),encoding='utf-8')
    (RUNTIME/'state.json').write_text(json.dumps({k:v for k,v in state.items() if k not in ['owner_dsns','app_dsns']},indent=2),encoding='utf-8')
    print(json.dumps({'runtime':str(RUNTIME),'port':port,'versions':state['versions'],'counts':state['counts'],
        'contracts':'six pinned files unchanged','source_archive':'SHA-256 matches','aoi':'not created or approved'},indent=2))

if __name__=='__main__':main()
