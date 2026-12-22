"""Real local review transactions; tests own and remove only their submitted reports."""
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from pathlib import Path
import json
import os
import psycopg
from tests.integration_completion import live,context,observation,post,map_chat
from shared.validation import validate

def headers():
 credential=json.loads((Path(os.environ['MIRQAB_COMPLETION_STATE']).parent/'reviewer.private.json').read_text(encoding='utf-8'))
 return {'Authorization':'Bearer '+credential['token']}

def submit_report(live):
 value=observation(live);field=live['records']['field-notes'];box=live['workspace']['areas'][0]['bounds']
 value.update(dataset_id='field-notes',dataset_version=field['version'],source_id='FIELD-NOTES',
  verification_status='unreviewed_field_observation',georeference_status='candidate',asset_id=None,
  latitude=(box[0][0]+box[1][0])/2,longitude=(box[0][1]+box[1][1])/2,
  raw_payload={'entry_mode':'public_report','description':'TEST_COMPLETION_REVIEW'},road_name_raw='TEST_REVIEW_STREET')
 post(live,'/v1/observations',value,'ObservationResult');return value

def decision(value,**extra):
 return {'decision_id':str(uuid4()),'observation_id':value['observation_id'],'decision':'approved','reason':'TEST_DOCUMENT_REVIEW_ONLY',
  'location_checked':True,'evidence_checked':True,'duplicate_checked':True,'evidence_summary':'TEST_ONLY_EVIDENCE_REFERENCE',
  'duplicate_of':None,'latitude':value['latitude'],'longitude':value['longitude'],'condition':.8,'exposure':.6,'accessibility':.4,**extra}

def review(live,payload,status=200):
 r=live['client'].post('/v1/reviews/decide',json=payload,headers=headers());assert r.status_code==status,r.text
 if status==200:validate('ReviewResult',r.json())
 return r.json()

def test_real_reviewer_auth_and_scope(live):
 r=live['client'].post('/v1/reviews/list',json={'state':'all','limit':100});assert r.status_code==401
 r=live['client'].post('/v1/reviews/list',json={'state':'all','limit':100},headers=headers());assert r.status_code==200
 validate('ReviewQueueResult',r.json());assert r.json()['reviewer_name']

def test_approval_persists_idempotently_and_scopes_map_chat(live):
 value=submit_report(live);payload=decision(value)
 review(live,{**payload,'evidence_checked':False},422)
 review(live,{**payload,'condition':None},422)
 review(live,{**payload,'latitude':0,'longitude':0},422)
 first=review(live,payload);again=review(live,payload)
 assert first['report']['review']==again['report']['review']
 assert first['report']['state']=='approved';assert first['report']['review']['reviewer_name']==first['reviewer_name']
 assert first['report']['review']['decided_at']
 review(live,{**payload,'decision_id':str(uuid4()),'reason':'TEST_DIFFERENT_DECISION'},409)
 with psycopg.connect(live['state']['owner_dsn']) as c:
  assert c.execute('select payload from geofix.pending_observation where observation_id=%s',(value['observation_id'],)).fetchone()[0]==value
  assert c.execute('select count(*) from geofix.report_review where observation_id=%s',(value['observation_id'],)).fetchone()[0]==1
  assert c.execute("select has_table_privilege('mirqab_completion_app','geofix.report_review','UPDATE')").fetchone()[0] is False
 metadata=post(live,'/v1/workspace',{'dataset_version':live['records']['field-notes']['version']},'WorkspaceResult')
 assert next(r for r in metadata['pending_reports'] if r['observation_id']==value['observation_id'])['review_state']=='approved'
 result=post(live,'/v1/chat/query',map_chat(live,report_id=value['observation_id'],include_simulation=False,include_pending=False,include_reviewed=True),'ChatResult')
 assert 'administratively approved' in result['data']['answer'];assert any('Score calculation' in fact['text'] for fact in result['data']['grounded_facts'])
 assert 'are generated' not in result['data']['answer'];assert result['citations'][0]['evidence_class']=='reviewed_report_not_field_verified'

def test_duplicate_evidence_and_reasoned_rejection(live):
 first=submit_report(live);second=submit_report(live)
 detail=live['client'].post('/v1/reviews/detail',json={'observation_id':second['observation_id']},headers=headers())
 assert detail.status_code==200,detail.text;validate('ReviewDetailResult',detail.json())
 assert any(r['observation_id']==first['observation_id'] and r['distance_m']<=30 for r in detail.json()['duplicate_candidates'])
 rejected=decision(second,decision='rejected',reason='TEST_DUPLICATE',duplicate_of=first['observation_id'],condition=None,exposure=None,accessibility=None)
 review(live,{**rejected,'reason':' '},422)
 review(live,{**rejected,'duplicate_of':second['observation_id']},422)
 review(live,rejected)
 excluded=live['client'].post('/v1/chat/query',json=map_chat(live,report_id=second['observation_id']))
 assert excluded.status_code==422

def test_concurrent_decisions_cannot_overwrite_each_other(live):
 value=submit_report(live);payloads=[decision(value),decision(value,decision='rejected',reason='TEST_OTHER_REVIEW')]
 def send(payload):return live['client'].post('/v1/reviews/decide',json=payload,headers=headers()).status_code
 with ThreadPoolExecutor(max_workers=2) as pool:results=list(pool.map(send,payloads))
 assert sorted(results)==[200,409]
