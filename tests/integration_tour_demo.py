"""Read-only opt-in checks of explicitly prepared persistent synthetic fixtures."""
import json,os
from pathlib import Path
import httpx,psycopg,pytest
from psycopg.rows import dict_row
from psycopg.conninfo import conninfo_to_dict
from ai_engine.map_chat import resolve
from ai_engine.narrative import packet
from shared.validation import validate

@pytest.fixture(scope='module')
def demo():
    path=os.getenv('MIRQAB_COMPLETION_STATE')
    if not path:pytest.skip('Explicit owned runtime required')
    runtime=Path(path).parent;state=json.loads(Path(path).read_text());manifest_path=runtime/'maintenance-tour-demo.private.json'
    if not manifest_path.exists():pytest.skip('Explicit synthetic tour fixtures required')
    manifest=json.loads(manifest_path.read_text(encoding='utf-8'));marker=json.loads((runtime/'owned-runtime.json').read_text());info=conninfo_to_dict(state['owner_dsn'])
    assert state['purpose']=='mirqab-completion-demo' and marker['marker']==state['marker'] and info['host']=='127.0.0.1' and info['dbname']=='mirqab_completion_demo'
    with psycopg.connect(state['owner_dsn'],row_factory=dict_row) as c,httpx.Client(base_url='http://127.0.0.1:8036',timeout=35) as client:
        assert str(c.execute('select system_identifier from pg_control_system()').fetchone()['system_identifier'])==state['system_identifier']
        records={r['dataset_id']:r for r in client.get('/v1/datasets').json()['datasets']}
        w=client.post('/v1/workspace',json={'dataset_version':records['simulation']['version']}).json()
        a=dict(dataset_version=records['simulation']['version'],aoi_id=w['areas'][0]['aoi_id'],language='ar',question='ليش هاي الأولوية؟',include_historical=False,map_context=dict(include_simulation=False,include_reviewed=True,include_pending=False))
        yield c,client,manifest,a

def test_demo_stays_synthetic_in_chat_and_does_not_enter_real_priority_cohort(demo):
    c,client,m,a=demo;rows=resolve(c,a,'simulation');ids=m['ids']
    assert len([r for r in rows if r['id'] in ids])==3
    assert {r['evidence_class'] for r in rows if r['id'] in ids}=={'synthetic_test_only'}
    for r in rows:
        if r['id'] in ids:
            card=packet(rows,{**a,'map_context':{**a['map_context'],'report_id':r['id']}})['presentation']
            assert card['status_kind']=='simulation'
        elif r['evidence_class']=='reviewed_report_not_field_verified':
            p=packet(rows,{**a,'map_context':{**a['map_context'],'report_id':r['id']}})
            assert 'المراجع' in p['blocks']['factor_origin']['plain']
            real_count=sum(x['evidence_class']=='reviewed_report_not_field_verified' for x in rows)
            assert p['presentation']['metrics'][1]['value'].endswith('/'+str(real_count))

def test_demo_routes_are_different_labelled_and_reject_mixed_real_reports(demo):
    c,client,m,a=demo;ids=m['ids']
    args=dict(dataset_version=m['dataset_version'],aoi_id=m['aoi_id'],network_version=m['network_version'],observation_ids=ids,start_observation_id=ids[0],mode='pedestrian',return_to_start=False)
    results={}
    for objective in ['priority','distance']:
        response=client.post('/v1/maintenance/tour',json={**args,'objective':objective});assert response.status_code==200
        result=response.json();validate('TourResult',result);assert result['status']=='completed';results[objective]=result
        assert any('TEST ONLY' in w for w in result['warnings'])
        assert all(s['evidence_class']=='synthetic_test_only' for s in result['citations'] if s['source_id']==m['source_id'])
    assert results['distance']['data']['total_distance_m']<results['priority']['data']['total_distance_m']-50
    real=next((r for r in resolve(c,a,'simulation') if r['evidence_class']=='reviewed_report_not_field_verified'),None)
    if real:
        assert client.post('/v1/maintenance/tour',json={**args,'objective':'distance','observation_ids':[ids[0],real['id']]}).status_code==422
