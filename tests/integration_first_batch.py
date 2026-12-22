"""Opt-in database review. Run explicitly; never uses the user's normal DSNs."""
import json
import os
from copy import deepcopy
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from shared.validation import ROOT, validate
from tests.first_batch_support import build_review_app, domain_types, read_state

EXAMPLES=json.loads((ROOT/'tests/fixtures/requests.json').read_text(encoding='utf-8'))


@pytest.fixture(scope='module')
def runtime():
    if not os.getenv('MIRQAB_FIRST_BATCH_STATE'):
        pytest.skip('Explicit private first-batch review runtime required')
    return read_state()


@pytest.fixture
def synthetic(runtime):
    """All fabricated geometry and writes stay in the dedicated contract-test DB."""
    token=uuid4().hex[:12]
    dataset='TEST_ONLY_DATASET_'+token;version='TEST_ONLY_VERSION_'+token
    source='TEST_ONLY_SOURCE_'+token;other='TEST_ONLY_OTHER_SOURCE_'+token
    aoi='TEST_ONLY_AOI_'+token
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        c.execute("insert into geofix.dataset(dataset_id,version,label,state,record_count,accepted_at,accepted_by) values(%s,%s,'SYNTHETIC TEST ONLY','historical',2,now(),'synthetic_test_only')",(dataset,version))
        for source_id in [source,other]:
            c.execute("insert into geofix.source_document(source_id,title,source_kind,license_status) values(%s,'SYNTHETIC TEST ONLY','research','synthetic_test_only')",(source_id,))
        c.execute("insert into geofix.study_area values(%s,%s,'TEST_ONLY_AOI_VERSION','reviewed','{\"synthetic_test_only\":true}',ST_Multi(ST_MakeEnvelope(0,0,1,1,4326)))",(aoi,dataset))
        for n in [1,2]:
            c.execute("insert into geofix.asset(asset_id,dataset_id,source_id,asset_type,name_raw,geometry_state,geom,raw_payload) values(%s,%s,%s,'road','SYNTHETIC TEST ONLY','verified',ST_GeomFromText('LINESTRING(0 0,0.001 0)',4326),'{\"synthetic_test_only\":true}')",(f'TEST_ONLY_ASSET_{token}_{n}',dataset,source))
        # The other source exists but has no association with this dataset.
    client=TestClient(build_review_app(runtime,dataset='contracts',enabled=('list_datasets','search_assets','create_observation')))
    try:
        yield {'client':client,'dataset':dataset,'version':version,'source':source,'other_source':other,'aoi':aoi}
    finally:
        client.close()
        # Remove only this fixture's UUID-scoped synthetic rows, never catalogue data.
        with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
            members=c.execute('select source_id from geofix.staging_record where dataset_id=%s union select source_id from geofix.asset where dataset_id=%s union select source_id from geofix.observation where dataset_id=%s',(dataset,dataset,dataset)).fetchall()
            for table in ('pending_observation','observation','asset','study_area','staging_record'):
                c.execute(f'delete from geofix.{table} where dataset_id=%s',(dataset,))
            c.execute('delete from geofix.dataset where dataset_id=%s',(dataset,))
            c.execute('delete from geofix.source_document where source_id=any(%s)',([source,other]+[r[0] for r in members],))


def payload(synthetic):
    value=deepcopy(EXAMPLES['create_observation'])
    value.update(observation_id='TEST_ONLY_REVIEW_'+uuid4().hex,dataset_id=synthetic['dataset'],source_id=synthetic['source'],
        source_locator='SYNTHETIC TEST ONLY',verification_status='synthetic_test_only',
        raw_payload={'synthetic_test_only':True})
    return value


def test_real_catalogue_through_http_matches_imported_source_and_preserves_review_gates(runtime):
    client=TestClient(build_review_app(runtime))
    response=client.get('/v1/datasets')
    assert response.status_code==200
    validate('DatasetResult',response.json())
    assert response.json()['datasets']==[{'dataset_id':'history','version':runtime['source_sha256'],'state':'historical','record_count':146,'source_ids':['NAJ2021','NAJ2024','RAB2018']}]
    with psycopg.connect(runtime['owner_dsns']['mirqab_catalog_review']) as c:
        assert c.execute('select count(*) from geofix.staging_record').fetchone()[0]==146
        assert c.execute('select count(*) from geofix.historical_assessment').fetchone()[0]==130
        assert c.execute('select count(*) from geofix.observation where geom is null').fetchone()[0]==16
        assert c.execute('select count(*) from geofix.study_area').fetchone()[0]==0
        assert c.execute('select count(*) from geofix.dataset where accepted_at is not null').fetchone()[0]==0


def test_review_catalogue_identity_cannot_write_and_normal_app_stays_unconfigured(runtime):
    with psycopg.connect(runtime['app_dsns']['catalog']) as c:
        assert c.execute("select has_table_privilege(current_user,'geofix.dataset','INSERT')").fetchone()[0] is False
        assert c.execute("select has_table_privilege(current_user,'geofix.pending_observation','INSERT')").fetchone()[0] is False
        assert c.execute('show transaction_read_only').fetchone()[0]=='on'
        assert c.execute("select has_database_privilege('mirqab_contract_app','mirqab_catalog_review','CONNECT')").fetchone()[0] is False
    assert TestClient(app).get('/v1/datasets').status_code==501


def test_only_catalogue_is_enabled_on_the_real_snapshot_profile(runtime):
    client=TestClient(build_review_app(runtime))
    for operation in ['search_assets','create_observation']:
        route='/v1/assets/search' if operation=='search_assets' else '/v1/observations'
        response=client.post(route,json=EXAMPLES[operation])
        assert response.status_code==501 and response.json()['error']['code']=='NOT_IMPLEMENTED'


def test_unaccepted_real_snapshot_search_is_data_not_ready_instead_of_empty_success(runtime):
    client=TestClient(build_review_app(runtime,enabled=('list_datasets','search_assets')))
    value={**EXAMPLES['search_assets'],'dataset_version':runtime['source_sha256'],'aoi_id':'UNAPPROVED_REVIEW_AREA'}
    response=client.post('/v1/assets/search',json=value)
    assert response.status_code==503 and response.json()['error']['code']=='DATA_NOT_READY'


def test_database_submission_commits_exact_source_text_to_pending_table(runtime,synthetic):
    value=payload(synthetic)
    value.update(source_station_raw='  0+050 → 0+075  ',source_direction_raw=' TEST_ONLY_DIRECTION ',chainage_start_m=0,chainage_end_m=25)
    response=synthetic['client'].post('/v1/observations',json=value)
    assert response.status_code==200
    validate('ObservationResult',response.json())
    assert response.json()['state']=='pending_review'
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        assert c.execute('select payload from geofix.pending_observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==value
        assert c.execute('select count(*) from geofix.observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==0


def test_duplicate_submission_is_rejected_without_inserting_a_second_row(runtime,synthetic):
    value=payload(synthetic)
    first=synthetic['client'].post('/v1/observations',json=value)
    second=synthetic['client'].post('/v1/observations',json=value)
    assert first.status_code==200
    assert second.status_code==422 and second.json()['error']['code']=='INVALID_ARGUMENT'
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        assert c.execute('select count(*) from geofix.pending_observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==1


def test_unknown_reference_failure_rolls_back_without_pending_row(runtime,synthetic):
    value=payload(synthetic);value['source_id']='TEST_ONLY_NONEXISTENT_SOURCE'
    response=synthetic['client'].post('/v1/observations',json=value)
    assert response.status_code==422 and response.json()['error']['code']=='INVALID_ARGUMENT'
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        assert c.execute('select count(*) from geofix.pending_observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==0


def test_native_xy_unlocated_form_payload_should_be_accepted(synthetic):
    value=payload(synthetic);value.update(source_x=250000,source_y=170000)
    validate('Observation',value)
    assert synthetic['client'].post('/v1/observations',json=value).status_code==200


@pytest.mark.xfail(strict=True,reason='REVIEW-GAP-01: form permits optional independent/equal chainage values; domain requires a strictly increasing pair')
@pytest.mark.parametrize('end',[None,0],ids=['partial-pair','equal-endpoints'])
def test_schema_valid_partial_chainage_should_match_form_behavior(synthetic,end):
    value=payload(synthetic);value.update(chainage_start_m=0,chainage_end_m=end)
    validate('Observation',value)
    assert synthetic['client'].post('/v1/observations',json=value).status_code==200


def test_source_outside_dataset_should_not_be_accepted(runtime,synthetic):
    value=payload(synthetic);value['source_id']=synthetic['other_source']
    assert synthetic['client'].post('/v1/observations',json=value).status_code==422
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        assert c.execute('select count(*) from geofix.pending_observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==0


def test_synthetic_search_returns_schema_valid_result(synthetic):
    value={'dataset_version':synthetic['version'],'aoi_id':synthetic['aoi'],'include_historical':True,'limit':200}
    response=synthetic['client'].post('/v1/assets/search',json=value)
    assert response.status_code==200
    validate('SearchResult',response.json())
    assert len(response.json()['data']['features']['features'])==2
    assert response.json()['provenance']['dataset_version']==synthetic['version']


@pytest.mark.parametrize('limit,partial',[(1,True),(2,False),(3,False),(200,False)])
@pytest.mark.parametrize('historical',[False,True])
def test_search_limit_warns_only_when_additional_matches_exist(synthetic,limit,partial,historical):
    value={'dataset_version':synthetic['version'],'aoi_id':synthetic['aoi'],'include_historical':historical,'limit':limit}
    response=synthetic['client'].post('/v1/assets/search',json=value)
    assert response.status_code==200
    result=response.json()
    validate('SearchResult',result)
    features=result['data']['features']['features']
    assert len(features)==min(limit,2)
    assert len(result['citations'])==len(features)
    assert [f['id'] for f in features]==sorted(f['id'] for f in features)
    assert [r['locator'] for r in result['citations']]==[f['id'] for f in features]
    assert result['data']['next_cursor'] is None
    assert any('partial' in warning.lower() for warning in result['warnings']) is partial


def test_empty_search_is_not_reported_as_partial(runtime,synthetic):
    aoi='TEST_ONLY_EMPTY_AOI_'+uuid4().hex
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        c.execute("insert into geofix.study_area values(%s,%s,'TEST ONLY','reviewed','{}',ST_Multi(ST_MakeEnvelope(2,2,3,3,4326)))",(aoi,synthetic['dataset']))
    response=synthetic['client'].post('/v1/assets/search',json={'dataset_version':synthetic['version'],'aoi_id':aoi,'include_historical':False,'limit':1})
    assert response.status_code==200
    result=response.json()
    validate('SearchResult',result)
    assert result['status']=='insufficient_evidence'
    assert result['data']['features']['features']==[] and result['citations']==[]
    assert result['warnings']==[] and result['data']['next_cursor'] is None


@pytest.mark.parametrize('association',['staging_record','asset','observation'])
def test_each_catalogued_source_association_allows_submission(runtime,synthetic,association):
    token=uuid4().hex
    source='TEST_ONLY_MEMBER_'+token
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        c.execute("insert into geofix.source_document(source_id,title,source_kind,license_status) values(%s,'SYNTHETIC TEST ONLY','research','synthetic_test_only')",(source,))
        if association=='staging_record':
            c.execute("insert into geofix.staging_record(dataset_id,source_id,source_locator,raw_payload,validation_state) values(%s,%s,'TEST ONLY','{}','unreviewed')",(synthetic['dataset'],source))
        elif association=='asset':
            c.execute("insert into geofix.asset(asset_id,dataset_id,source_id,asset_type,geometry_state,geom,raw_payload) values(%s,%s,%s,'road','candidate',ST_GeomFromText('LINESTRING(0 0,0.001 0)',4326),'{}')",('TEST_ONLY_ASSET_'+token,synthetic['dataset'],source))
        else:
            c.execute("insert into geofix.observation(observation_id,dataset_id,source_id,source_locator,georeference_status,verification_status,date_precision,raw_payload) values(%s,%s,%s,'TEST ONLY','unlocated','synthetic_test_only','unknown','{}')",('TEST_ONLY_OBS_'+token,synthetic['dataset'],source))
    value=payload(synthetic);value['source_id']=source
    catalogue=synthetic['client'].get('/v1/datasets').json()['datasets']
    assert source in next(d['source_ids'] for d in catalogue if d['dataset_id']==synthetic['dataset'])
    response=synthetic['client'].post('/v1/observations',json=value)
    assert response.status_code==200
    assert response.json()['state']=='pending_review'
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        assert c.execute('select payload from geofix.pending_observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==value


def test_source_from_another_snapshot_cannot_bootstrap_an_empty_dataset(runtime,synthetic):
    dataset='TEST_ONLY_EMPTY_'+uuid4().hex
    with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
        c.execute("insert into geofix.dataset(dataset_id,version,label,state,record_count) values(%s,%s,'SYNTHETIC TEST ONLY','historical',0)",(dataset,dataset+'_VERSION'))
    try:
        value=payload(synthetic);value['dataset_id']=dataset
        # This source is valid and associated with the other (original) dataset.
        assert synthetic['client'].post('/v1/observations',json=value).status_code==422
        assert synthetic['client'].post('/v1/observations',json=value).status_code==422
        catalogue=synthetic['client'].get('/v1/datasets').json()['datasets']
        assert next(d['source_ids'] for d in catalogue if d['dataset_id']==dataset)==[]
        with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
            assert c.execute('select count(*) from geofix.pending_observation where dataset_id=%s',(dataset,)).fetchone()[0]==0
    finally:
        with psycopg.connect(runtime['owner_dsns']['mirqab_contract_tests']) as c:
            c.execute('delete from geofix.pending_observation where dataset_id=%s',(dataset,))
            c.execute('delete from geofix.dataset where dataset_id=%s',(dataset,))
