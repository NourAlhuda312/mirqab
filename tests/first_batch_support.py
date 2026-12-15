"""Opt-in integration-review support; never imported by the default HTTP app."""
import hashlib
import importlib
import json
import os
from pathlib import Path

import psycopg
from psycopg.conninfo import conninfo_to_dict

from backend.app.first_batch import FirstBatchServices
from backend.app.main import create_app
from shared.validation import ROOT

CONTRACT_FILES = ('backend/app/services.py','shared/validation.py','backend/app/schema/definitions.json',
    'backend/app/schema/operations.json','backend/app/schema/openapi.json','backend/app/schema/tools.json')
PINNED_BADRI = '0989bae178af36cdacc114a309654948ef4cd3f4'


class ReviewState(dict):
    def __repr__(self):
        return '<Private first-batch review state; credentials omitted>'


def read_state():
    value = os.getenv('MIRQAB_FIRST_BATCH_STATE')
    if not value:
        raise RuntimeError('Set an explicit private first-batch review state path')
    path = Path(value).resolve()
    state = json.loads(path.read_text(encoding='utf-8'))
    root = Path(state['runtime']).resolve()
    marker = json.loads((root/'owned-runtime.json').read_text(encoding='utf-8'))
    if path.parent != root or state['purpose'] != 'mirqab-first-batch-review' or state['marker'] != marker['id'] or marker['purpose'] != state['purpose']:
        raise RuntimeError('Not an owned integration-review runtime')
    if state['badri_commit'] != PINNED_BADRI:
        raise RuntimeError('Review source is not the pinned Badri commit')
    source = Path(state['badri_root']).resolve()
    if not source.is_relative_to(root):
        raise RuntimeError('Review source must stay within its private runtime')
    hashes = json.loads((root/'snapshot-hashes.json').read_text(encoding='utf-8'))
    for name, expected in hashes.items():
        candidate = (source/name).resolve()
        if not candidate.is_relative_to(source) or hashlib.sha256(candidate.read_bytes()).hexdigest() != expected:
            raise RuntimeError('Pinned source content changed')
    for name in CONTRACT_FILES:
        if (ROOT/name).read_text(encoding='utf-8') != (source/name).read_text(encoding='utf-8'):
            raise RuntimeError('Canonical contract mismatch: ' + name)
    for key, database in [('catalog','mirqab_catalog_review'),('contracts','mirqab_contract_tests')]:
        info = conninfo_to_dict(state['app_dsns'][key])
        if info.get('host') != '127.0.0.1' or int(info['port']) != state['port'] or info['dbname'] != database:
            raise RuntimeError('Connection is not the expected isolated database')
    owner = conninfo_to_dict(state['owner_dsns']['postgres'])
    if owner.get('host') != '127.0.0.1' or int(owner['port']) != state['port'] or owner['dbname'] != 'postgres':
        raise RuntimeError('Invalid isolated cluster identity connection')
    for name, dsn in state['owner_dsns'].items():
        info = conninfo_to_dict(dsn)
        if name not in {'postgres','mirqab_catalog_review','mirqab_contract_tests'} or info.get('host')!='127.0.0.1' or int(info['port'])!=state['port'] or info['dbname']!=name:
            raise RuntimeError('Unexpected review owner database target')
    with psycopg.connect(state['owner_dsns']['postgres']) as c:
        actual = str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])
        if actual != state['system_identifier']:
            raise RuntimeError('The port does not belong to the owned review cluster')
    return ReviewState(state)


def domain_types(state):
    """Read the frozen domain modules without merging files into either branch."""
    source = Path(state['badri_root'])
    for name in ('backend.app','shared','gis','routing','rag','ai_engine','scripts'):
        module = importlib.import_module(name)
        location = str(source.joinpath(*name.split('.')))
        if location not in module.__path__:
            module.__path__.append(location)
    for name in ('backend.app.adapter','shared.domain','gis.services','ai_engine.cache','rag.evidence','routing.path'):
        module=importlib.import_module(name)
        if Path(module.__file__).resolve()!=source.joinpath(*name.split('.')).with_suffix('.py').resolve():
            raise RuntimeError('A domain module was loaded outside the pinned review snapshot')
    services = importlib.import_module('backend.app.adapter').Services
    failure = importlib.import_module('shared.domain').DomainError
    return services, failure


def build_review_app(state, *, dataset='catalog', enabled=('list_datasets',)):
    services, failure = domain_types(state)
    implementation = services(state['app_dsns'][dataset], access='nour-badri-isolated-review')
    return create_app(services=FirstBatchServices(implementation, failure, enabled_operations=enabled))


def catalog_app():
    """Explicit Uvicorn review factory. Default backend.app.main:app is untouched."""
    return build_review_app(read_state())
