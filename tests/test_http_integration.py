"""HTTP-boundary checks only. Injected doubles never run in the normal app."""
import asyncio
import json
from copy import deepcopy
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from backend.app.dependencies import get_services
from backend.app.errors import ERROR_POLICY, ServiceFailure
from backend.app.main import app, create_app
from shared.validation import DEFINITIONS, OPERATIONS, ROOT, validate

EXAMPLES = json.loads((ROOT / 'tests/fixtures/requests.json').read_text(encoding='utf-8'))
REQUEST_ID = '4e9f4bc0-4f3c-4b3e-a27d-5e3c66ad4331'
PROVENANCE = {
    'dataset_version': 'TEST_ONLY_DATASET_V1', 'method_version': 'TEST_ONLY_METHOD',
    'corpus_version': None, 'embedding_version': None, 'network_version': None,
    'aoi_version': None, 'computed_at': '2026-12-14T00:00:00Z', 'cache_hit': False,
}
EMPTY_FEATURES = {'type': 'FeatureCollection', 'features': []}
POST_OPERATIONS = [op for op in OPERATIONS if op['input']]


@pytest.fixture(autouse=True)
def reviewer_test_settings(monkeypatch):
    monkeypatch.setenv('MIRQAB_REVIEW_TOKEN','TEST_ONLY_REVIEW_TOKEN_0000000000000000')
    monkeypatch.setenv('MIRQAB_REVIEWER_NAME','TEST_ONLY_REVIEWER')

def result_for(operation, arguments):
    """Minimal synthetic envelopes for testing dispatch/validation, not analysis."""
    if operation=='plan_maintenance_tour':
        return {'request_id':REQUEST_ID,'status':'no_path','data':{'objective':arguments['objective'],'mode':arguments['mode'],'return_to_start':arguments['return_to_start'],'algorithm':'exact-directed-held-karp','ordered_stops':[],'legs':[],'excluded':[],'total_distance_m':None,'connection_distance_m':0,'features':deepcopy(EMPTY_FEATURES)},'citations':[],'warnings':[],'provenance':deepcopy(PROVENANCE)}
    if operation == 'list_report_reviews':
        return {'request_id':REQUEST_ID,'reviewer_name':'TEST_ONLY_REVIEWER','reports':[],'has_more':False}
    if operation in {'get_report_review','decide_report_review'}:
        value={'request_id':REQUEST_ID,'reviewer_name':'TEST_ONLY_REVIEWER','report':{'observation_id':'TEST_REVIEW_REPORT','source_id':'FIELD-NOTES','category':'Other','street':None,'latitude':None,'longitude':None,'description':None,'landmark':None,'source_locator':None,'submitted_at':'2026-12-16T00:00:00Z','state':'pending_review','review':None}}
        if operation=='get_report_review':value.update(duplicate_candidates=[],bounds=None)
        return value
    if operation == 'list_datasets':
        return {'request_id': REQUEST_ID, 'datasets': [{
            'dataset_id': 'TEST_ONLY_DATASET', 'version': 'TEST_ONLY_V1',
            'state': 'historical', 'record_count': None, 'source_ids': ['TEST_ONLY_SOURCE'],
        }]}
    if operation == 'create_observation':
        return {'request_id': REQUEST_ID, 'observation_id': arguments['observation_id'], 'state': 'pending_review'}
    if operation == 'describe_workspace':
        return {'request_id':REQUEST_ID,'dataset_id':'TEST_ONLY_DATASET','dataset_version':arguments['dataset_version'],
                'areas':[],'networks':[],'observations':[],'counts':dict(assets=0,observations=0,pending=0,historical_assessments=0),'warnings':[]}
    if operation in {'search_assets', 'find_nearby_issues'}:
        data = {'features': deepcopy(EMPTY_FEATURES), 'unlocated_record_ids': ['TEST_ONLY_UNLOCATED'], 'next_cursor': None}
    elif operation == 'rank_maintenance':
        data = {'ranked_items': [], 'excluded_record_ids': ['TEST_ONLY_UNLOCATED'], 'features': deepcopy(EMPTY_FEATURES)}
    elif operation == 'compute_route':
        data = {'vertex_ids': [], 'edge_ids': [], 'total_cost_m': None, 'features': deepcopy(EMPTY_FEATURES)}
    elif operation == 'retrieve_evidence':
        data = {'passages': []}
    else:
        data = {'answer': 'TEST_ONLY_ANSWER', 'features': deepcopy(EMPTY_FEATURES), 'unlocated_record_ids': [], 'tool_trace': []}
    return {'request_id': REQUEST_ID, 'status': 'completed', 'data': data,
            'citations': [], 'warnings': ['TEST_ONLY_SOURCE_WARNING'], 'provenance': deepcopy(PROVENANCE)}


class RecordingServices:
    def __init__(self, response=None, failure=None):
        self.calls = []
        self.response = response
        self.failure = failure

    async def execute(self, operation, arguments):
        self.calls.append((operation, deepcopy(arguments)))
        if self.failure is not None:
            raise self.failure
        if self.response is not None:
            return self.response
        return result_for(operation, arguments)


def send(client, operation, payload=None):
    arguments = deepcopy(EXAMPLES[operation['id']]) if operation['input'] else None
    return client.request(operation['method'], operation['path'], json=arguments if payload is None else payload,headers={'Authorization':'Bearer TEST_ONLY_REVIEW_TOKEN_0000000000000000'})


def assert_error(response, status, code):
    assert response.status_code == status
    payload = response.json()
    validate('Error', payload)
    assert payload['error']['code'] == code
    UUID(payload['error']['request_id'])
    assert 'TEST_ONLY_SECRET' not in response.text
    return payload


@pytest.mark.parametrize('operation', OPERATIONS, ids=lambda op: op['id'])
def test_explicit_injection_dispatches_each_operation_and_preserves_its_envelope(operation):
    services = RecordingServices()
    client = TestClient(create_app(services))
    response = send(client, operation)
    arguments = EXAMPLES[operation['id']] if operation['input'] else {}
    assert response.status_code == 200
    assert services.calls == [(operation['id'], arguments)]
    assert response.json() == result_for(operation['id'], arguments)
    validate(operation['output'], response.json())


@pytest.mark.parametrize('operation', POST_OPERATIONS, ids=lambda op: op['id'])
def test_schema_invalid_arguments_never_reach_execute(operation):
    services = RecordingServices()
    client = TestClient(create_app(services))
    arguments = deepcopy(EXAMPLES[operation['id']])
    arguments['TEST_ONLY_SECRET'] = 'not part of the contract'
    assert_error(send(client, operation, arguments), 422, 'INVALID_ARGUMENT')
    assert services.calls == []


@pytest.mark.parametrize('body', [b'{', b'\xff', b'{"value":NaN}', b'{"value":Infinity}'])
def test_invalid_json_never_dispatches(body):
    services = RecordingServices()
    client = TestClient(create_app(services))
    response = client.post('/v1/chat/query', content=body, headers={'content-type': 'application/json'})
    assert_error(response, 400, 'INVALID_ARGUMENT')
    assert services.calls == []


@pytest.mark.parametrize('operation', OPERATIONS, ids=lambda op: op['id'])
def test_invalid_output_is_rejected_for_each_declared_operation(operation):
    client = TestClient(create_app(RecordingServices(response={'request_id': REQUEST_ID})))
    assert_error(send(client, operation), 503, 'PROVIDER_UNAVAILABLE')


@pytest.mark.parametrize('code,status', [
    ('NOT_IMPLEMENTED', 501), ('INVALID_ARGUMENT', 422), ('DATA_NOT_READY', 503),
    ('PROVIDER_UNAVAILABLE', 503), ('TIMEOUT', 503), ('NOT_FOUND', 422), ('INSUFFICIENT_EVIDENCE', 503),
])
def test_explicit_http_boundary_failures_use_existing_error_codes_and_statuses(code, status):
    services = RecordingServices(failure=ServiceFailure(code))
    response = TestClient(create_app(services)).get('/v1/datasets')
    payload = assert_error(response, status, code)
    assert payload['error']['message'] == ERROR_POLICY[code][1]


@pytest.mark.parametrize('failure,status,code', [
    (NotImplementedError('TEST_ONLY_SECRET'), 501, 'NOT_IMPLEMENTED'),
    (TimeoutError('TEST_ONLY_SECRET'), 503, 'TIMEOUT'),
    (RuntimeError('TEST_ONLY_SECRET'), 503, 'PROVIDER_UNAVAILABLE'),
])
def test_service_failures_are_sanitized_in_responses_and_transport_logs(failure, status, code, caplog):
    response = TestClient(create_app(RecordingServices(failure=failure))).get('/v1/datasets')
    assert_error(response, status, code)
    assert 'TEST_ONLY_SECRET' not in caplog.text


@pytest.mark.parametrize('value', [float('nan'), float('inf'), {'TEST_ONLY_SECRET'}, object()])
def test_schema_open_properties_cannot_bypass_json_serialization_checks(value):
    result = result_for('search_assets', {})
    result['data']['features']['features'] = [{
        'type': 'Feature', 'id': 'TEST_ONLY_FEATURE', 'geometry': None,
        'properties': {'TEST_ONLY_PROPERTY': value},
    }]
    client = TestClient(create_app(RecordingServices(response=result)))
    operation = next(op for op in OPERATIONS if op['id'] == 'search_assets')
    assert_error(send(client, operation), 503, 'PROVIDER_UNAVAILABLE')


@pytest.mark.parametrize('operation_id,status', [('compute_route', 'no_path'), ('query_chat', 'insufficient_evidence')])
def test_domain_result_status_is_preserved_without_fabricating_an_http_error(operation_id, status):
    result = result_for(operation_id, {})
    result['status'] = status
    client = TestClient(create_app(RecordingServices(response=result)))
    operation = next(op for op in OPERATIONS if op['id'] == operation_id)
    response = send(client, operation)
    assert response.status_code == 200
    assert response.json() == result


def test_observation_input_is_transported_losslessly_and_unreviewed_receipt_is_not_promoted():
    services = RecordingServices()
    value = deepcopy(EXAMPLES['create_observation'])
    value.update(source_station_raw='  0+050 → 0+075  ', source_direction_raw=' TEST_ONLY_DIRECTION ',
                 chainage_start_m=0, chainage_end_m=25, latitude=None, longitude=None)
    client = TestClient(create_app(services))
    response = client.post('/v1/observations', json=value)
    assert response.status_code == 200
    assert services.calls == [('create_observation', value)]
    assert response.json()['state'] == 'pending_review'
    assert response.json()['observation_id'] == value['observation_id']


def test_provider_override_supports_async_lifecycle_and_is_local_to_its_app():
    services = RecordingServices()
    events = []

    async def provider():
        events.append('enter')
        try:
            yield services
        finally:
            events.append('exit')

    isolated = create_app()
    isolated.dependency_overrides[get_services] = provider
    assert TestClient(isolated).get('/v1/datasets').status_code == 200
    assert events == ['enter', 'exit']
    assert_error(TestClient(create_app()).get('/v1/datasets'), 501, 'NOT_IMPLEMENTED')
    assert_error(TestClient(app).get('/v1/datasets'), 501, 'NOT_IMPLEMENTED')
    assert app.state.mirqab_services is None
    assert app.dependency_overrides == {}


@pytest.mark.parametrize('failure,code', [(ServiceFailure('DATA_NOT_READY'), 'DATA_NOT_READY'), (RuntimeError('TEST_ONLY_SECRET'), 'PROVIDER_UNAVAILABLE')])
def test_dependency_resolution_failures_have_safe_error_envelopes(failure, code, monkeypatch):
    async def provider():
        raise failure

    monkeypatch.setenv('API_ORIGIN', 'http://test.invalid')
    isolated = create_app()
    isolated.dependency_overrides[get_services] = provider
    response = TestClient(isolated).get('/v1/datasets', headers={'origin': 'http://test.invalid'})
    assert_error(response, 503, code)
    assert response.headers['access-control-allow-origin'] == 'http://test.invalid'


def test_execution_deadline_cancels_a_cooperative_service():
    events = []

    class WaitingServices:
        async def execute(self, operation, arguments):
            try:
                await asyncio.Event().wait()
            finally:
                events.append('cancelled')

    client = TestClient(create_app(WaitingServices(), service_timeout_seconds=0.01))
    assert_error(client.get('/v1/datasets'), 503, 'TIMEOUT')
    assert events == ['cancelled']


def test_factory_rejects_invalid_deadlines_without_touching_shared_configuration():
    for value in [0, -1, float('inf'), float('nan'), True, '30']:
        with pytest.raises(ValueError):
            create_app(service_timeout_seconds=value)


def test_health_is_not_a_readiness_claim_and_openapi_remains_canonical():
    services = RecordingServices()
    client = TestClient(create_app(services))
    health = client.get('/healthz')
    validate('Health', health.json())
    assert health.json()['features_implemented'] is False
    assert services.calls == []
    canonical = json.loads((ROOT / 'backend/app/schema/openapi.json').read_text(encoding='utf-8'))
    assert client.get('/openapi.json').json() == canonical
    assert set(ERROR_POLICY) == set(DEFINITIONS['Error']['properties']['error']['properties']['code']['enum'])
    for operation in OPERATIONS:
        statuses = canonical['paths'][operation['path']][operation['method'].lower()]['responses']
        assert all(str(status) in statuses for status, _ in ERROR_POLICY.values())


def test_invalid_service_shapes_and_unrecognized_error_codes_do_not_become_success():
    class SynchronousService:
        def execute(self, operation, arguments):
            return result_for(operation, arguments)

    assert_error(TestClient(create_app(SynchronousService())).get('/v1/datasets'), 503, 'PROVIDER_UNAVAILABLE')
    with pytest.raises(ValueError):
        ServiceFailure('TEST_ONLY_UNDECLARED_CODE')


def test_invalid_observation_success_state_is_not_rewritten_into_a_receipt():
    services = RecordingServices(response={'request_id': REQUEST_ID, 'observation_id': 'TEST_ONLY_OBS', 'state': 'verified_current'})
    operation = next(op for op in OPERATIONS if op['id'] == 'create_observation')
    assert_error(send(TestClient(create_app(services)), operation), 503, 'PROVIDER_UNAVAILABLE')
