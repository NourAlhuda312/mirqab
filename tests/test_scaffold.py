import asyncio
import json
import os
import sys
from copy import deepcopy
from fastapi.testclient import TestClient
from jsonschema import ValidationError
import pytest
from backend.app.main import app
from shared.validation import ROOT, OPERATIONS, validate
from mcp_server.server import call_tool, list_tools
from scripts.check_project import run

EXAMPLES = json.loads((ROOT / 'tests/fixtures/requests.json').read_text(encoding='utf-8'))
CLIENT = TestClient(app)

def test_project_integrity():
    run()

def test_liveness_does_not_claim_readiness():
    response = CLIENT.get('/healthz')
    assert response.status_code == 200
    validate('Health', response.json())
    assert response.json()['features_implemented'] is False

@pytest.mark.parametrize('op', OPERATIONS, ids=[o['id'] for o in OPERATIONS])
def test_every_domain_endpoint_is_explicitly_unimplemented(op):
    response = CLIENT.request(op['method'], op['path'], json=EXAMPLES.get(op['id']) if op['input'] else None)
    assert response.status_code == 501
    validate('Error', response.json())
    assert response.json()['error']['code'] == 'NOT_IMPLEMENTED'

def test_invalid_radius_is_rejected_before_dispatch():
    value = deepcopy(EXAMPLES['find_nearby_issues']);value['radius_m'] = 2001
    response = CLIENT.post('/v1/issues/nearby', json=value)
    assert response.status_code == 422
    validate('Error', response.json())

def test_unrecognized_arguments_and_malformed_json_are_rejected():
    value = deepcopy(EXAMPLES['compute_route']);value['sql'] = 'not an allowed argument'
    assert CLIENT.post('/v1/analysis/route', json=value).status_code == 422
    response = CLIENT.post('/v1/chat/query', content='{', headers={'content-type':'application/json'})
    assert response.status_code == 400
    validate('Error', response.json())

def test_historical_fixture_has_no_invented_position_or_date():
    value = EXAMPLES['create_observation']
    assert value['verification_status'] == 'synthetic_test_only'
    assert value['latitude'] is None and value['longitude'] is None
    assert value['observation_date'] is None
    value = deepcopy(value);value['latitude'] = 91
    with pytest.raises(ValidationError):
        validate('Observation', value)

def test_mcp_tools_discovery_matches_shared_operations():
    tools = asyncio.run(list_tools())
    assert {t.name for t in tools} == {o['mcp'] for o in OPERATIONS if o['mcp']}
    assert all(t.inputSchema['type'] == 'object' for t in tools)

@pytest.mark.parametrize('op', [o for o in OPERATIONS if o['mcp']], ids=[o['mcp'] for o in OPERATIONS if o['mcp']])
def test_valid_mcp_tools_return_explicit_error(op):
    result = asyncio.run(call_tool(op['mcp'], EXAMPLES[op['id']]))
    assert result.isError is True
    validate('Error', result.structuredContent)
    assert result.structuredContent['error']['code'] == 'NOT_IMPLEMENTED'
    assert json.loads(result.content[0].text) == result.structuredContent

def test_mcp_invalid_and_unknown_calls():
    invalid = asyncio.run(call_tool('compute_route', {'sql':'not allowed'}))
    assert invalid.structuredContent['error']['code'] == 'INVALID_ARGUMENT'
    unknown = asyncio.run(call_tool('execute_sql', {}))
    assert unknown.structuredContent['error']['code'] == 'NOT_FOUND'

def test_real_stdio_mcp_handshake_discovery_and_explicit_error():
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
    async def scenario():
        params = StdioServerParameters(command=sys.executable, args=['-m','mcp_server.server'], cwd=str(ROOT), env={'PYTHONPATH':os.environ.get('PYTHONPATH',''),'PYTHONDONTWRITEBYTECODE':'1'})
        async with stdio_client(params) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                tools = await session.list_tools()
                assert len(tools.tools) == 5
                response = await session.call_tool('search_assets', EXAMPLES['search_assets'])
                assert response.isError is True
                payload = response.structuredContent or json.loads(response.content[0].text)
                validate('Error', payload)
                assert payload['error']['code'] == 'NOT_IMPLEMENTED'
    asyncio.run(scenario())
