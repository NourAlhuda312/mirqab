"""Runtime composition tests. Synthetic responses never activate real data."""
import asyncio

import pytest
from fastapi.testclient import TestClient

from backend.app.runtime import ALL_OPERATIONS, DomainServiceBridge, RuntimeSettings, create_runtime_app
from backend.app.errors import ServiceFailure
from shared.domain import DomainError
from tests.test_http_integration import EXAMPLES, result_for


class RecordingDomain:
    def __init__(self, failure=None):
        self.calls=[]; self.failure=failure
    async def execute(self, operation, arguments):
        self.calls.append((operation,arguments))
        if self.failure:
            raise self.failure
        return result_for(operation, arguments)


@pytest.mark.parametrize('operation',sorted(ALL_OPERATIONS))
def test_runtime_bridge_forwards_all_canonical_operations(operation):
    source=RecordingDomain()
    arguments=EXAMPLES.get(operation,{})
    result=asyncio.run(DomainServiceBridge(source).execute(operation,arguments))
    assert result==result_for(operation,arguments)
    assert source.calls==[(operation,arguments)]


def test_runtime_does_not_configure_or_contact_database_without_explicit_dsn(monkeypatch):
    monkeypatch.delenv('MIRQAB_DSN',raising=False)
    client=TestClient(create_runtime_app())
    assert client.get('/v1/datasets').status_code==501
    response=client.get('/readyz')
    assert response.status_code==503
    assert response.json()=={'status':'not_configured','database_connected':False}


def test_server_operation_allowlist_blocks_calls_without_forwarding():
    source=RecordingDomain()
    bridge=DomainServiceBridge(source,{'list_datasets'})
    with pytest.raises(NotImplementedError):
        asyncio.run(bridge.execute('create_observation',{}))
    assert not source.calls
    with pytest.raises(ValueError):
        DomainServiceBridge(source,{'arbitrary_sql'})


@pytest.mark.parametrize('code',['INVALID_ARGUMENT','DATA_NOT_READY','TEST_ONLY_UNKNOWN'])
def test_only_domain_codes_cross_runtime_boundary(code):
    with pytest.raises(ServiceFailure) as exc:
        asyncio.run(DomainServiceBridge(RecordingDomain(DomainError(code,'TEST_ONLY_SECRET'))).execute('list_datasets',{}))
    assert exc.value.code==(code if code!='TEST_ONLY_UNKNOWN' else 'PROVIDER_UNAVAILABLE')
    assert 'TEST_ONLY_SECRET' not in str(exc.value)


def test_runtime_configuration_hides_credentials_and_validates_operations(monkeypatch):
    monkeypatch.setenv('MIRQAB_DSN','TEST_ONLY_SECRET')
    monkeypatch.setenv('MIRQAB_ENABLED_OPERATIONS',' list_datasets, search_assets ')
    settings=RuntimeSettings.from_environment()
    assert settings.enabled_operations=={'list_datasets','search_assets'}
    assert 'TEST_ONLY_SECRET' not in repr(settings)
    monkeypatch.setenv('MIRQAB_ENABLED_OPERATIONS','arbitrary_sql')
    with pytest.raises(ValueError):
        RuntimeSettings.from_environment()
