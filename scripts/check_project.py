"""Check design/scaffold integrity without external services or source mutation."""
import ast
import json
import re
import subprocess
from pathlib import Path
from xml.etree import ElementTree as E
from jsonschema import Draft202012Validator
import yaml
from pglast import parse_sql
from shared.validation import ROOT, DEFINITIONS, OPERATIONS, schema, validate
from scripts.generate_api import build

def run():
    for name in DEFINITIONS:
        Draft202012Validator.check_schema(schema(name))
    api, mcp = build()
    assert api == json.loads((ROOT / 'backend/app/schema/openapi.json').read_text(encoding='utf-8')), 'Regenerate OpenAPI'
    assert mcp == json.loads((ROOT / 'backend/app/schema/tools.json').read_text(encoding='utf-8')), 'Regenerate MCP'
    examples = json.loads((ROOT / 'tests/fixtures/requests.json').read_text(encoding='utf-8'))
    for op in OPERATIONS:
        if op['input']:
            validate(op['input'], examples[op['id']])
    xml = E.parse(ROOT / 'docs/diagrams/Mirqab.drawio').getroot()
    assert len(xml.findall('diagram')) == 4
    for diagram in xml.findall('diagram'):
        cells = diagram.findall('.//mxCell')
        ids = [c.attrib['id'] for c in cells]
        assert len(ids) == len(set(ids)), 'Duplicate diagram IDs'
        assert len([c for c in cells if c.get('vertex') == '1']) >= 12
        for cell in cells:
            for attr in ('source', 'target'):
                if cell.get(attr):
                    assert cell.get(attr) in ids
        assert all(c.find('mxGeometry') is not None for c in cells if c.get('edge') == '1')
    ddl = (ROOT / 'database/design/001_schema.sql').read_text(encoding='utf-8')
    parse_sql(ddl)
    tables = re.findall(r'CREATE TABLE geofix\.(\w+)', ddl)
    assert len(tables) == 14
    erd = next(d for d in xml.findall('diagram') if d.get('id') == 'erd')
    erd_ids = {c.get('id') for c in erd.findall('.//mxCell')}
    assert set(tables) <= erd_ids
    init = (ROOT / 'database/init/001_extensions.sql').read_text(encoding='utf-8')
    parse_sql(init)
    for extension in ('postgis', 'vector', 'pgrouting'):
        assert f'CREATE EXTENSION IF NOT EXISTS {extension};' in init
    compose = yaml.safe_load((ROOT / 'docker-compose.yml').read_text(encoding='utf-8'))
    assert set(compose['services']) == {'db', 'setup', 'app'}
    assert 'ports' not in compose['services']['db']
    assert compose['services']['app']['ports'][0].startswith('127.0.0.1:')
    assert compose['services']['app']['depends_on']['setup']['condition']=='service_completed_successfully'
    assert all('admin' not in v for v in compose['services']['app']['volumes'])
    from demo.seed import data
    bundle=data()
    assert len(bundle['roads']['features']) == 962
    assert len(bundle['history']['historical_road_assessments']) == 130
    assert len(bundle['history']['historical_distress_observations']) == 16
    compose = yaml.safe_load((ROOT / 'compose.advanced.yml').read_text(encoding='utf-8'))
    assert set(compose['services']) == {'db', 'api', 'frontend', 'mcp'}
    mounts = compose['services']['db']['volumes']
    assert any('./database/init:' in v for v in mounts)
    assert not any('database/design' in v for v in mounts), 'Review DDL must not auto-apply'
    assert compose['services']['mcp']['tty'] is False
    assert compose['services']['mcp']['profiles'] == ['tools']
    for svc in compose['services'].values():
        for port in svc.get('ports', []):
            assert port.startswith('127.0.0.1:')
    assert not any(k.startswith('GROQ') for k in compose['services']['frontend'].get('environment', {}))
    for path in ROOT.rglob('*.py'):
        if any(part in {'.git', 'node_modules', '.mirqab'} or part.startswith('.venv') for part in path.parts):
            continue
        ast.parse(path.read_text(encoding='utf-8'), filename=str(path))
    if (ROOT / '.git').exists():
        tracked = subprocess.check_output(['git', '-C', str(ROOT), 'ls-files'], text=True).splitlines()
        assert '.env' not in tracked, 'Do not track real environment credentials'
        assert not any('/node_modules/' in '/' + name or name.startswith('.venv') for name in tracked)
    metrics = json.loads((ROOT / 'data/manifest.json').read_text(encoding='utf-8'))
    assert (metrics['historical_assessments'], metrics['historical_point_observations'], metrics['current_verified_observations']) == (130, 16, 0)
    assert 'November' in (ROOT / 'docs/DATA.md').read_text(encoding='utf-8')

    print('PASS: schemas, generated schemas, request fixtures, four editable diagrams, 14-table SQL syntax, extension declarations, Compose structure and data-integrity baseline.')

if __name__ == '__main__':
    run()
