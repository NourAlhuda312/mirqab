import asyncio
import pytest
from fastapi.testclient import TestClient
from backend.app.errors import ServiceFailure
from backend.app.first_batch import FirstBatchServices
from backend.app.main import app, create_app
from shared.validation import validate


class DomainFailure(Exception):
    def __init__(self, code):
        self.code=code
        super().__init__('TEST_ONLY_PRIVATE_SQL_OR_DSN')


class Services:
    def __init__(self, failure=None): self.calls=[];self.failure=failure
    async def execute(self, operation, arguments):
        self.calls.append((operation, arguments))
        if self.failure: raise self.failure
        return {'request_id':'4e9f4bc0-4f3c-4b3e-a27d-5e3c66ad4331','datasets':[]}


def test_catalogue_is_forwarded_without_changing_envelopes_or_arguments():
    source=Services();client=TestClient(create_app(FirstBatchServices(source,DomainFailure)))
    response=client.get('/v1/datasets')
    assert response.status_code==200
    validate('DatasetResult',response.json())
    assert source.calls==[('list_datasets',{})]
    assert response.json()['request_id']=='4e9f4bc0-4f3c-4b3e-a27d-5e3c66ad4331'


@pytest.mark.parametrize('code,status',[('DATA_NOT_READY',503),('INVALID_ARGUMENT',422),('NOT_FOUND',422),('TIMEOUT',503),('NOT_IMPLEMENTED',501),('TEST_ONLY_UNKNOWN',503)])
def test_only_explicit_domain_errors_are_translated_without_details(code,status):
    source=Services(DomainFailure(code));client=TestClient(create_app(FirstBatchServices(source,DomainFailure)))
    response=client.get('/v1/datasets')
    assert response.status_code==status
    validate('Error',response.json())
    assert response.json()['error']['code']==(code if code!='TEST_ONLY_UNKNOWN' else 'PROVIDER_UNAVAILABLE')
    assert 'TEST_ONLY_PRIVATE' not in response.text


def test_catalogue_only_profile_blocks_submission_search_and_unrelated_services():
    source=Services();bridge=FirstBatchServices(source,DomainFailure)
    for operation in ['search_assets','create_observation','query_chat','compute_route']:
        with pytest.raises(NotImplementedError): asyncio.run(bridge.execute(operation,{}))
    assert source.calls==[]


def test_unknown_exception_attributes_are_not_trusted_as_domain_codes():
    error=RuntimeError('TEST_ONLY_PRIVATE');error.code='INVALID_ARGUMENT'
    client=TestClient(create_app(FirstBatchServices(Services(error),DomainFailure)))
    response=client.get('/v1/datasets')
    assert response.status_code==503 and response.json()['error']['code']=='PROVIDER_UNAVAILABLE'


def test_enabling_operations_outside_the_first_batch_is_rejected():
    with pytest.raises(ValueError): FirstBatchServices(Services(),DomainFailure,enabled_operations=['query_chat'])
    with pytest.raises(TypeError): FirstBatchServices(Services(),Exception)


def test_review_wrapper_does_not_enable_the_normal_application():
    assert app.state.mirqab_services is None
    assert TestClient(app).get('/v1/datasets').status_code==501
