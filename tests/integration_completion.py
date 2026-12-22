"""Explicit real HTTP/PostGIS/pgRouting/MCP checks on the owned local demo only."""
from copy import deepcopy
import json
import os
from pathlib import Path
from uuid import uuid4

import httpx
import psycopg
from psycopg.conninfo import conninfo_to_dict
import pytest

from shared.validation import ROOT,validate


@pytest.fixture(scope='module')
def live():
    location=os.getenv('MIRQAB_COMPLETION_STATE')
    if not location:
        pytest.skip('Explicit private completion state required')
    path=Path(location).resolve()
    state=json.loads(path.read_text(encoding='utf-8'))
    marker=json.loads((path.parent/'owned-runtime.json').read_text(encoding='utf-8'))
    info=conninfo_to_dict(state['owner_dsn'])
    if state['purpose']!='mirqab-completion-demo' or marker['marker']!=state['marker'] or info['host']!='127.0.0.1' or info['dbname']!='mirqab_completion_demo':
        raise RuntimeError('Not the owned completion database')
    with psycopg.connect(state['owner_dsn']) as c:
        assert str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])==state['system_identifier']
    client=httpx.Client(base_url='http://127.0.0.1:8036',timeout=35)
    catalogue=client.get('/v1/datasets').json()
    validate('DatasetResult',catalogue)
    records={row['dataset_id']:row for row in catalogue['datasets']}
    assert records['simulation']['version']==state['simulation_version']
    value=client.post('/v1/workspace',json={'dataset_version':state['simulation_version']})
    assert value.status_code==200
    workspace=value.json();validate('WorkspaceResult',workspace)
    result={'client':client,'state':state,'records':records,'workspace':workspace,'submitted':[]}
    try:
        yield result
    finally:
        client.close()
        with psycopg.connect(state['owner_dsn']) as c:
            c.execute('delete from geofix.report_review where observation_id=any(%s)',(result['submitted'],))
            c.execute('delete from geofix.pending_observation where observation_id=any(%s)',(result['submitted'],))


def post(live,route,value,model):
    response=live['client'].post(route,json=value)
    assert response.status_code==200,response.text
    result=response.json();validate(model,result)
    return result


def context(live):
    return {'dataset_version':live['state']['simulation_version'],'aoi_id':live['workspace']['areas'][0]['aoi_id']}


def map_chat(live,**scope):
    return {**context(live),'question':'Why priority?','language':'en','include_historical':False,
            'map_context':{'include_simulation':True,'include_pending':True,**scope}}

def test_grounded_followup_keeps_the_same_report_and_expands_actual_calculation(live):
    selected=live['workspace']['observations'][0]['observation_id']
    first_args=map_chat(live,report_id=selected)
    first=post(live,'/v1/chat/query',first_args,'ChatResult')
    second=post(live,'/v1/chat/query',{**first_args,'question':'Explain more','previous_questions':[first_args['question']]},'ChatResult')
    assert first['data']['answer_mode']=='local'
    assert second['data']['answer']!=first['data']['answer']
    assert 'Score calculation' in second['data']['answer']
    assert second['data']['features']==first['data']['features']
    assert second['citations']==first['citations']
    assert not second['provenance']['cache_hit']


def test_map_context_selected_report_priority_and_citations(live):
    selected=live['workspace']['observations'][0]
    result=post(live,'/v1/chat/query',map_chat(live,report_id=selected['observation_id']),'ChatResult')
    assert any('Score calculation' in fact['text'] for fact in result['data']['grounded_facts'])
    assert 'simulated' in result['data']['answer']
    assert result['data']['features']['features'][0]['id']==selected['observation_id']
    assert not result['provenance']['cache_hit']
    assert len(result['citations'])<=2


def test_map_context_filters_and_tampered_selection(live):
    selected=live['workspace']['observations'][0]
    result=post(live,'/v1/chat/query',map_chat(live,street='TEST_NO_SUCH_STREET'),'ChatResult')
    assert result['status']=='insufficient_evidence'
    assert result['data']['features']['features']==[]
    wrong=map_chat(live,report_id=selected['observation_id'],include_simulation=False)
    assert live['client'].post('/v1/chat/query',json=wrong).status_code==422
    category=selected['category_raw']
    lat,lon=selected['latitude'],selected['longitude']
    result=post(live,'/v1/chat/query',map_chat(live,category=category,include_pending=False,
        report_id=selected['observation_id'],bounds=[lon-.000001,lat-.000001,lon+.000001,lat+.000001]),'ChatResult')
    assert result['data']['features']['features'][0]['id']==selected['observation_id']
    assert all(f['properties']['category']==category for f in result['data']['features']['features'])
    wrong=map_chat(live,bounds=[35.3,32.2,35.1,32.3])
    assert live['client'].post('/v1/chat/query',json=wrong).status_code==422


def test_map_pending_report_stays_unapproved_in_chat_and_survives_reload(live):
    value=observation(live)
    field=live['records']['field-notes']
    field_workspace=post(live,'/v1/workspace',{'dataset_version':field['version']},'WorkspaceResult')
    box=live['workspace']['areas'][0]['bounds']
    value.update(dataset_id='field-notes',dataset_version=field['version'],source_id='FIELD-NOTES',
                 verification_status='unreviewed_field_observation',georeference_status='candidate',
                 latitude=(box[0][0]+box[1][0])/2,longitude=(box[0][1]+box[1][1])/2,
                 raw_payload={'entry_mode':'public_report','description':'TEST_COMPLETION_CONTEXT'},
                 road_name_raw='TEST_COMPLETION_STREET',asset_id=None)
    post(live,'/v1/observations',value,'ObservationResult')
    result=post(live,'/v1/chat/query',map_chat(live,report_id=value['observation_id']),'ChatResult')
    assert 'pending review' in result['data']['answer']
    assert 'no calculated repair priority' in result['data']['answer']
    assert result['citations'][0]['evidence_class']=='unreviewed_field_observation'
    assert 'Score calculation' not in result['data']['answer']
    again=post(live,'/v1/chat/query',map_chat(live,report_id=value['observation_id']),'ChatResult')
    assert not again['provenance']['cache_hit']
    refreshed=post(live,'/v1/workspace',{'dataset_version':field['version']},'WorkspaceResult')
    assert any(row['observation_id']==value['observation_id'] for row in refreshed['pending_reports'])


def observation(live):
    value=deepcopy(json.loads((ROOT/'tests/fixtures/requests.json').read_text(encoding='utf-8'))['create_observation'])
    value.update(observation_id='TEST_COMPLETION_'+uuid4().hex,dataset_id='simulation',
                 dataset_version=live['state']['simulation_version'],source_id='SIMULATION',source_locator='SYNTHETIC TEST ONLY',
                 verification_status='synthetic_test_only',raw_payload={'synthetic_test_only':True})
    live['submitted'].append(value['observation_id'])
    return value


def test_real_readiness_and_data_separation(live):
    response=live['client'].get('/readyz')
    assert response.status_code==200
    assert set(response.json()['extensions'])>={'postgis','pgrouting'}
    assert live['records']['history']['record_count']==146
    assert live['records']['history']['state']=='historical'
    assert live['records']['simulation']['state']=='simulation'
    assert live['records']['osm']['state']=='provisional'
    assert live['records']['field-notes']['record_count']==0
    assert live['workspace']['counts']['observations']==18
    assert len(live['workspace']['networks'][0]['vertices'])>2


def test_actual_search_limit_and_simulation_warning(live):
    result=post(live,'/v1/assets/search',{**context(live),'limit':1,'include_historical':False},'SearchResult')
    assert len(result['data']['features']['features'])==1
    assert len(result['citations'])==1
    assert any('partial' in text.lower() for text in result['warnings'])
    assert any('SIMULATION' in text for text in result['warnings'])


@pytest.mark.parametrize('start,end',[(None,None),(0,None),(None,25),(0,0),(0,25)])
def test_point_section_and_unknown_chainage_save_and_retry_without_duplication(live,start,end):
    value=observation(live)
    value.update(chainage_start_m=start,chainage_end_m=end,source_station_raw='  SOURCE STATION  ',source_direction_raw=' SOURCE DIRECTION ')
    first=post(live,'/v1/observations',value,'ObservationResult')
    again=post(live,'/v1/observations',value,'ObservationResult')
    assert first['observation_id']==again['observation_id']==value['observation_id']
    assert first['state']==again['state']=='pending_review'
    with psycopg.connect(live['state']['owner_dsn']) as c:
        assert c.execute('select payload from geofix.pending_observation where observation_id=%s',(value['observation_id'],)).fetchall()==[(value,)]
        assert c.execute('select count(*) from geofix.observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==0
    changed={**value,'category_raw':'different content'}
    assert live['client'].post('/v1/observations',json=changed).status_code==422


@pytest.mark.parametrize('change',[{'dataset_version':'STALE_VERSION'},{'source_id':'RAB2018'},
                                  {'asset_id':'nonexistent-asset'},{'chainage_start_m':25,'chainage_end_m':0}])
def test_invalid_version_source_asset_and_reversed_section_are_rejected(live,change):
    value=observation(live);value.update(change)
    assert live['client'].post('/v1/observations',json=value).status_code==422


def test_registered_empty_field_channel_accepts_only_pending_unreviewed_evidence(live):
    value=observation(live)
    value.update(dataset_id='field-notes',dataset_version='field-notes-v1',source_id='FIELD-NOTES',
                 verification_status='unreviewed_field_observation')
    post(live,'/v1/observations',value,'ObservationResult')
    with psycopg.connect(live['state']['owner_dsn']) as c:
        assert c.execute("select count(*) from geofix.observation where dataset_id='field-notes'").fetchone()[0]==0


def test_simulated_priorities_do_not_allow_current_cohort(live):
    value={**context(live),'cohort':'synthetic_test_only','weights':{'condition':0.5,'exposure':0.25,'accessibility':0.25},'method_version':'weighted-v1','limit':100}
    result=post(live,'/v1/analysis/priorities',value,'PriorityResult')
    items=result['data']['ranked_items']
    assert len(items)==18
    assert [row['score'] for row in items]==sorted((row['score'] for row in items),reverse=True)
    assert all(row['evidence_class']=='synthetic_test_only' for row in result['citations'])
    assert live['client'].post('/v1/analysis/priorities',json={**value,'cohort':'verified_current'}).status_code==503


def test_actual_routing_distance_reverse_and_equal_vertex(live):
    network=live['workspace']['networks'][0];vertices=network['vertices']
    value={'dataset_version':live['state']['simulation_version'],'network_version':network['network_version'],
           'start_vertex_id':vertices[0]['vertex_id'],'end_vertex_id':vertices[-1]['vertex_id'],'mode':'pedestrian','cost_profile':'distance_m'}
    result=post(live,'/v1/analysis/route',value,'RouteResult')
    assert result['status']=='completed' and result['data']['total_cost_m']>0
    with psycopg.connect(live['state']['owner_dsn']) as c:
        length=c.execute('select sum(ST_Length(geom::geography)) from geofix.network_edge where network_version=%s and edge_id=any(%s)',
                         (network['network_version'],result['data']['edge_ids'])).fetchone()[0]
    assert result['data']['total_cost_m']==pytest.approx(length)
    reverse=post(live,'/v1/analysis/route',{**value,'start_vertex_id':value['end_vertex_id'],'end_vertex_id':value['start_vertex_id']},'RouteResult')
    assert reverse['data']['total_cost_m']==pytest.approx(length)
    same=post(live,'/v1/analysis/route',{**value,'end_vertex_id':value['start_vertex_id']},'RouteResult')
    assert same['data']['total_cost_m']==0


def test_nearby_simulation_stays_geographically_bounded(live):
    value={**context(live),'observation_id':live['workspace']['observations'][0]['observation_id'],'radius_m':200,'include_historical':False}
    result=post(live,'/v1/issues/nearby',value,'SearchResult')
    assert all(row['properties']['distance_m']<=200 for row in result['data']['features']['features'])
    assert all(row['evidence_class']=='synthetic_test_only' for row in result['citations'])


def test_historical_text_retrieval_is_labelled_and_cited(live):
    value={'corpus_version':live['state']['corpus_version'],'question':'حالة الرصف مؤشر PCI','top_k':3,'language':'ar'}
    result=post(live,'/v1/evidence/search',value,'RagResult')
    assert result['status']=='completed' and result['data']['passages']
    assert all(row['evidence_class'].startswith('historical') for row in result['citations'])
    if live['state']['rag_mode']=='vector':
        assert live['state']['embedding_model'] in result['provenance']['embedding_version']
        negative=post(live,'/v1/evidence/search',{**value,'question':'penguin antarctic ice ocean'},'RagResult')
        assert negative['status']=='insufficient_evidence' and not negative['citations']
    else:
        assert any('full-text' in text for text in result['warnings'])


def test_real_stdio_mcp_assistant_and_cache(live):
    value={**context(live),'question':'Show maintenance priorities','language':'en','include_historical':False}
    result=post(live,'/v1/chat/query',value,'ChatResult')
    assert result['status']=='completed' and result['citations']
    assert result['data']['tool_trace'][0]['tool']=='rank_maintenance'
    assert any('Groq generation is not active' in text for text in result['warnings'])
    cached=post(live,'/v1/chat/query',value,'ChatResult')
    assert cached['provenance']['cache_hit'] is True


def test_snapshot_identity_cannot_be_replaced_in_place(live):
    with psycopg.connect(live['state']['owner_dsn']) as c:
        with pytest.raises(psycopg.errors.RaiseException):
            with c.transaction():
                c.execute("update geofix.dataset set version='BAD_STALE_REPLACEMENT' where dataset_id='simulation'")


def test_historical_assistant_uses_loaded_model_and_cited_mcp_handler(live):
    workspace=post(live,'/v1/workspace',{'dataset_version':live['state']['corpus_dataset']},'WorkspaceResult')
    assert len(workspace['assessments'])==130
    result=post(live,'/v1/chat/query',{'dataset_version':live['state']['corpus_dataset'],
        'aoi_id':workspace['areas'][0]['aoi_id'],'include_historical':True,
        'question':'حالة الرصف مؤشر PCI','language':'ar'},'ChatResult')
    assert result['status']=='completed' and result['citations']
    assert result['data']['tool_trace'][0]['tool']=='retrieve_evidence'


def test_public_report_remains_pending_and_is_read_back_for_the_map(live):
    location=live['workspace']['observations'][0]
    value=observation(live)
    value.update(dataset_id='field-notes',dataset_version='field-notes-v1',source_id='FIELD-NOTES',
                 verification_status='unreviewed_field_observation',georeference_status='candidate',
                 latitude=location['latitude'],longitude=location['longitude'],category_raw='Pothole',
                 raw_payload={'entry_mode':'public_report','description':'TEST ONLY PUBLIC REPORT','nearby_landmark':'TEST ONLY'})
    post(live,'/v1/observations',value,'ObservationResult')
    loaded=post(live,'/v1/workspace',{'dataset_version':'field-notes-v1'},'WorkspaceResult')
    row=next(item for item in loaded['pending_reports'] if item['observation_id']==value['observation_id'])
    assert row['category']=='Pothole' and row['description']=='TEST ONLY PUBLIC REPORT'
    assert row['latitude']==value['latitude'] and row['longitude']==value['longitude']
    with psycopg.connect(live['state']['owner_dsn']) as c:
        assert c.execute('select count(*) from geofix.observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==0
    outside={**value,'observation_id':'TEST_COMPLETION_'+uuid4().hex,'latitude':0,'longitude':0}
    live['submitted'].append(outside['observation_id'])
    assert live['client'].post('/v1/observations',json=outside).status_code==422
