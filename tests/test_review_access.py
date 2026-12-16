from copy import deepcopy
from fastapi.testclient import TestClient
import pytest
from backend.app.main import create_app
from backend.app.reviews import execute
from backend.app.review_identity import reviewer_identity
from shared.domain import DomainError
from tests.test_http_integration import RecordingServices,EXAMPLES

@pytest.mark.parametrize('operation,path',[('list_report_reviews','/v1/reviews/list'),('get_report_review','/v1/reviews/detail'),('decide_report_review','/v1/reviews/decide')])
def test_review_routes_require_server_configured_credentials(monkeypatch,operation,path):
 monkeypatch.setenv('MIRQAB_REVIEW_TOKEN','TEST_ONLY_REVIEW_TOKEN_0000000000000000')
 monkeypatch.setenv('MIRQAB_REVIEWER_NAME','TEST_ONLY_REVIEWER')
 service=RecordingServices();client=TestClient(create_app(service))
 for headers in [{},{'Authorization':'Bearer WRONG_TEST_KEY'}]:
  response=client.post(path,json=EXAMPLES[operation],headers=headers)
  assert response.status_code==401
  assert not service.calls
  assert 'WRONG_TEST_KEY' not in response.text
 assert reviewer_identity.get() is None
 response=client.post(path,json=EXAMPLES[operation],headers={'Authorization':'Bearer TEST_ONLY_REVIEW_TOKEN_0000000000000000'})
 assert response.status_code==200
 assert reviewer_identity.get() is None

def test_direct_review_service_call_cannot_claim_a_reviewer():
 with pytest.raises(DomainError) as e:execute(None,'list_report_reviews',{})
 assert e.value.code=='AUTH_REQUIRED'

def test_client_cannot_spoof_reviewer_name_or_decision_time(monkeypatch):
 monkeypatch.setenv('MIRQAB_REVIEW_TOKEN','TEST_ONLY_REVIEW_TOKEN_0000000000000000');monkeypatch.setenv('MIRQAB_REVIEWER_NAME','TEST_ONLY_REVIEWER')
 service=RecordingServices();client=TestClient(create_app(service))
 for extra in [{'reviewer_name':'TEST_SPOOF'},{'decided_at':'2000-01-01T00:00:00Z'}]:
  value={**deepcopy(EXAMPLES['decide_report_review']),**extra}
  assert client.post('/v1/reviews/decide',json=value,headers={'Authorization':'Bearer TEST_ONLY_REVIEW_TOKEN_0000000000000000'}).status_code==422
 assert not service.calls
