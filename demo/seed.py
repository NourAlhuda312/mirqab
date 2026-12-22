"""Initialise only the dedicated empty demo database. Repeat starts verify its marker."""
from pathlib import Path
import gzip
import hashlib
import json
import os
import secrets
from uuid import uuid4

import psycopg
from psycopg import sql
from psycopg.types.json import Jsonb
from psycopg.conninfo import make_conninfo
from psycopg.rows import dict_row

from scripts.load_snapshot import load
from scripts.scenario import populate, add_maintenance_network
from backend.app.reviews import decide

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / 'data/demo'
FIXTURE = ROOT / 'data/simulation/maintenance-tour-demo-v1.json'
INDEX = json.loads((DEMO/'index.json').read_text(encoding='utf8'))
VERSION = 'demo-1-' + hashlib.sha256((DEMO/'index.json').read_bytes()+FIXTURE.read_bytes()).hexdigest()[:16]


def secret(folder, name):
    folder.mkdir(parents=True, exist_ok=True)
    p = folder / name
    if not p.exists():
        with p.open('x', encoding='ascii') as fp:
            fp.write(secrets.token_urlsafe(36))
    value = p.read_text(encoding='ascii').strip()
    if len(value)<32:
        raise RuntimeError('Incomplete local credential file')
    return value


def data():
    def read(name):
        blob=gzip.decompress((DEMO/(name+'.gz')).read_bytes())
        if hashlib.sha256(blob).hexdigest()!=INDEX['files'][name]:
            raise ValueError('Invalid demo input '+name)
        return json.loads(blob)
    return dict(history=read('history.json'), roads=read('roads.geojson'), osm=INDEX['osm'])


def stops(c, network):
    fixture=json.loads(FIXTURE.read_text(encoding='utf8'))
    source=fixture['source_id']
    if network!=fixture['network_version'] or INDEX['osm']['sha256']!=fixture['osm_dataset_sha256']:
        raise ValueError('Incompatible tour graph')
    c.execute("""insert into geofix.source_document(source_id,title,source_kind,license_status,date_metadata)
                 values(%s,%s,'course',%s,%s)""",
              (source,fixture['source_title'],fixture['geometry_license_url'],Jsonb({'test_only':True})))
    c.execute("insert into geofix.dataset_source values('field-notes',%s,'Synthetic tour demo only')",(source,))
    for r in fixture['reports'] + fixture['extra_reports']:
        if not r['synthetic_test_only'] or not r['no_field_survey']:
            raise ValueError('Missing demo label')
        lat,lon,oid=r['latitude'],r['longitude'],r['observation_id']
        if not c.execute("""select 1 from geofix.network_vertex where network_version=%s and vertex_id=%s
                           and ST_DWithin(geom::geography,ST_SetSRID(ST_Point(%s,%s),4326)::geography,1)""",
                         (network,r['osm_node_id'],lon,lat)).fetchone():
            raise ValueError('Unmatched OSM stop')
        location=f"Synthetic tour demo v1; stop {r['label']}; original OSM node {r['osm_node_id']}"
        payload=dict(observation_id=oid,dataset_id='field-notes',dataset_version='field-notes-v1',
            source_id=source,source_locator=location,road_name_raw=r['street'],
            category_raw=r['category'],latitude=lat,longitude=lon,verification_status='synthetic_test_only',
            georeference_status='candidate',raw_payload={'test_only':True,'description':r['label']+' · '+r['detail']+' · '+fixture['source_title']})
        c.execute("""insert into geofix.pending_observation(observation_id,dataset_id,source_id,payload)
                     values(%s,'field-notes',%s,%s)""",(oid,source,Jsonb(payload)))
        if r.get('pending'):
            continue
        record=dict(decision_id=str(uuid4()),observation_id=oid,decision='approved',reason=fixture['notice'],
                    location_checked=True,duplicate_checked=True,evidence_checked=True,duplicate_of=None,
                    evidence_summary=location,latitude=lat,longitude=lon,
                    condition=r['condition'],exposure=r['exposure'],accessibility=r['accessibility'])
        with c.cursor(row_factory=dict_row) as cursor:
            decide(cursor,record,'Mirqab · simulation')


def prepare(owner_dsn, keys):
    app_password=secret(keys,'app.txt')
    secret(keys,'reviewer.txt')
    with psycopg.connect(owner_dsn) as c:
        if c.info.dbname!='mirqab_demo':
            raise RuntimeError('Expected the standalone mirqab_demo database')
        c.execute("select pg_advisory_xact_lock(63190277)")
        if c.execute("select to_regclass('public.mirqab_boot')").fetchone()[0]:
            if c.execute("select version from public.mirqab_boot").fetchall()!=[(VERSION,)]:
                raise RuntimeError('Different local release. Preserve this database and start a separate copy.')
            print('Reusing Mirqab data. No reports replaced.',flush=True)
            return
        if c.execute("select to_regnamespace('geofix')").fetchone()[0]:
            raise RuntimeError('Refusing to initialise an existing project schema')
        print('Building the Mirqab map, archive and walking graph ...',flush=True)
        c.execute('create extension if not exists postgis')
        c.execute('create extension if not exists pgrouting')
        for name in ('001_core.sql','002_review.sql','004_completion.sql','005_report_review.sql'):
            c.execute((ROOT/'database/migrations'/name).read_text(encoding='utf8'))
        if c.execute("select 1 from pg_available_extensions where name='vector'").fetchone():
            c.execute('create extension if not exists vector')
            c.execute((ROOT/'database/migrations/003_vector.sql').read_text(encoding='utf8'))
        load(c,data())
        state={'archive_sha256':INDEX['history_version']}
        populate(c,state)
        network=add_maintenance_network(c)
        stops(c,network)
        counts=c.execute("""select (select count(*) from geofix.observation where dataset_id='simulation'),
          (select count(*) from geofix.historical_assessment),
          (select count(*) from geofix.observation where dataset_id='history'),
          (select count(*) from geofix.report_review),
          (select count(*) from geofix.network_edge where network_version=%s)""",(network,)).fetchone()
        if counts!=(18,130,16,6,20962):
            raise RuntimeError('Unexpected demo rows: '+str(counts))
        c.execute(sql.SQL('create role mirqab_local login nosuperuser nocreatedb nocreaterole password {}').format(sql.Literal(app_password)))
        c.execute('grant mirqab_app to mirqab_local')
        c.execute('create table public.mirqab_boot(version text primary key)')
        c.execute('insert into public.mirqab_boot values(%s)',(VERSION,))
    print('Ready: 146 historical records, 18 simulated observations, 6 approved test reports (3 tour stops) and 2 pending tests.',flush=True)


def connection(host,port,user,password):
    return make_conninfo(host=host,port=port,dbname='mirqab_demo',user=user,password=password,connect_timeout=6)


if __name__=='__main__':
    prepare(connection('db',5432,'postgres',Path('/admin/password').read_text().strip()),Path('/keys'))
