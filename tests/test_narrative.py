import asyncio
from copy import deepcopy
import json
from types import SimpleNamespace
import pytest
from ai_engine.narrative import explain,packet,render,provider_plan
from ai_engine.map_chat import answer
from tests.test_map_chat import row,args

def case(language='en',pending=False):
    r=row('report',pending=pending)
    if not pending:r.update(evidence_class='reviewed_report_not_field_verified',reviewer_name='TEST_REVIEWER',reviewed_at='2026-12-16T00:00:00Z',condition=.78,exposure=.72,accessibility=.79)
    a=args(report_id='report');a.update(language=language)
    return [r],a

def test_followup_is_expanded_and_one_of_one_is_not_city_wide(monkeypatch):
    monkeypatch.setenv('MIRQAB_CHAT_MODE','local_tools')
    rows,a=case();first=asyncio.run(explain(rows,a,answer(rows,a)))
    a.update(question='Explain more',previous_questions=['Why does this report have this priority?'])
    second=asyncio.run(explain(rows,a,answer(rows,{**a,'question':'Why priority?'})))
    assert second[1]['answer']!=first[1]['answer']
    assert 'Score calculation' in second[1]['answer']
    assert '76.8/100' in second[1]['answer']
    assert 'only eligible observation' in first[1]['answer']
    assert 'city' in first[1]['answer']

@pytest.mark.parametrize('language',['en','ar'])
def test_groq_plan_cannot_omit_status_comparison_or_alter_envelope(monkeypatch,language):
    monkeypatch.setenv('MIRQAB_CHAT_MODE','groq');monkeypatch.setenv('GROQ_API_KEY','TEST_ONLY_PROVIDER_KEY');monkeypatch.setenv('GROQ_MODEL','TEST_MODEL')
    rows,a=case(language);a['question']='ليش الأولوية؟' if language=='ar' else 'Why priority?'
    base=answer(rows,a);before=deepcopy(base)
    async def planner(_a,_p):return {'paragraph_ids':['reason'],'detail':'plain'}
    result=asyncio.run(explain(rows,a,base,planner))
    assert result[1]['answer_mode']=='groq';assert '76.8/100' in result[1]['answer']
    assert result[2]==before[2] and result[1]['features']==before[1]['features']
    assert base==before
    assert 'TEST_REVIEWER' in result[1]['answer']
    assert ('الوحيد' if language=='ar' else 'only eligible') in result[1]['answer']

@pytest.mark.parametrize('bad',[{'paragraph_ids':['invented_status'],'detail':'plain'},
    {'paragraph_ids':['score'],'detail':'plain','answer':'Approved and score 999'},
    {'paragraph_ids':['score','score'],'detail':'plain'}, {'paragraph_ids':[],'detail':'plain'}])
def test_invalid_provider_output_falls_back_without_exposing_unsupported_claims(monkeypatch,bad):
    monkeypatch.setenv('MIRQAB_CHAT_MODE','groq');monkeypatch.setenv('GROQ_API_KEY','TEST_KEY');monkeypatch.setenv('GROQ_MODEL','TEST_MODEL')
    rows,a=case();base=answer(rows,a)
    async def planner(_a,_p):return bad
    result=asyncio.run(explain(rows,a,base,planner))
    assert result[1]['answer_mode']=='local_fallback';assert '999' not in result[1]['answer'];assert result[2]==base[2]

def test_pending_cannot_get_a_score_even_if_provider_requests_it(monkeypatch):
    monkeypatch.setenv('MIRQAB_CHAT_MODE','groq');monkeypatch.setenv('GROQ_API_KEY','TEST_KEY');monkeypatch.setenv('GROQ_MODEL','TEST_MODEL')
    rows,a=case(pending=True)
    async def planner(_a,_p):return {'paragraph_ids':['score'],'detail':'plain'}
    result=asyncio.run(explain(rows,a,answer(rows,a),planner))
    assert result[1]['answer_mode']=='local_fallback'
    assert 'pending review' in result[1]['answer']
    assert not any(f['id']=='score' for f in result[1]['grounded_facts'])

@pytest.mark.parametrize('failure',[TimeoutError('TEST_ONLY_PRIVATE_ERROR'),ValueError('TEST_ONLY_PRIVATE_ERROR')])
def test_provider_failure_has_labelled_local_answer_and_no_error_leak(monkeypatch,failure):
    monkeypatch.setenv('MIRQAB_CHAT_MODE','groq');monkeypatch.setenv('GROQ_API_KEY','TEST_KEY');monkeypatch.setenv('GROQ_MODEL','TEST_MODEL')
    rows,a=case()
    async def planner(_a,_p):raise failure
    result=asyncio.run(explain(rows,a,answer(rows,a),planner))
    assert result[1]['answer_mode']=='local_fallback';assert 'TEST_ONLY_PRIVATE_ERROR' not in json.dumps(result)

def test_identity_answer_distinguishes_configured_name_from_person(monkeypatch):
    monkeypatch.setenv('MIRQAB_CHAT_MODE','local_tools')
    rows,a=case('ar');a['question']='كيف عرف مين قيّم البلاغ؟'
    result=asyncio.run(explain(rows,a,answer(rows,a)))
    assert 'شخص ثاني' in result[1]['answer'] and 'نفس المفتاح' in result[1]['answer']

def test_sdk_request_contains_no_raw_records_or_credentials_in_prompt(monkeypatch):
    from ai_engine import narrative
    captured={}
    class Client:
        def __init__(self,**kwargs):self.chat=SimpleNamespace(completions=self)
        async def __aenter__(self):return self
        async def __aexit__(self,*args):pass
        async def create(self,**kwargs):
            captured.update(kwargs)
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps({'paragraph_ids':['reason'],'detail':'plain'})))])
    monkeypatch.setattr(narrative,'AsyncGroq',Client)
    monkeypatch.setenv('GROQ_API_KEY','TEST_ONLY_PROVIDER_KEY');monkeypatch.setenv('GROQ_MODEL','TEST_MODEL');monkeypatch.setenv('MIRQAB_REVIEW_TOKEN','TEST_ONLY_REVIEW_KEY');monkeypatch.setenv('MIRQAB_DSN','TEST_ONLY_DSN')
    rows,a=case();rows[0]['description']='TEST_ONLY_PRIVATE_DESCRIPTION';a['question']='why TEST_ONLY_REVIEW_KEY gsk_TEST_SECRET'
    asyncio.run(provider_plan(a,packet(rows,a)))
    prompt=json.dumps(captured['messages'])
    for value in ['TEST_ONLY_PROVIDER_KEY','TEST_ONLY_REVIEW_KEY','TEST_ONLY_DSN','TEST_ONLY_PRIVATE_DESCRIPTION','TEST_REVIEWER','Test street','gsk_TEST_SECRET']:assert value not in prompt
    assert 'tools' not in captured
    assert captured['response_format']=={'type':'json_object'}

@pytest.mark.parametrize('http_status,content,expected',[(200,'{"paragraph_ids":["reason"],"detail":"plain"}','groq'),(200,'not json','local_fallback'),(429,'TEST_PRIVATE_PROVIDER_ERROR','local_fallback')])
def test_actual_groq_sdk_transport_and_invalid_or_rate_limited_response(monkeypatch,http_status,content,expected):
    import httpx
    from groq import AsyncGroq
    from ai_engine import narrative
    monkeypatch.setenv('MIRQAB_CHAT_MODE','groq');monkeypatch.setenv('GROQ_API_KEY','TEST_ONLY_KEY');monkeypatch.setenv('GROQ_MODEL','TEST_MODEL')
    def handler(request):
        body=json.loads(request.content)
        assert request.url.path.endswith('/chat/completions')
        assert body['model']=='TEST_MODEL' and body['response_format']=={'type':'json_object'}
        if http_status!=200:return httpx.Response(http_status,json={'error':{'message':content,'type':'rate_limit_error'}})
        return httpx.Response(200,json={'id':'TEST_COMPLETION','object':'chat.completion','created':0,'model':'TEST_MODEL','choices':[{'index':0,'finish_reason':'stop','message':{'role':'assistant','content':content}}]})
    def factory(**kwargs):return AsyncGroq(**kwargs,http_client=httpx.AsyncClient(transport=httpx.MockTransport(handler)))
    monkeypatch.setattr(narrative,'AsyncGroq',factory)
    rows,a=case();result=asyncio.run(explain(rows,a,answer(rows,a)))
    assert result[1]['answer_mode']==expected
    assert 'TEST_PRIVATE_PROVIDER_ERROR' not in json.dumps(result)
    assert '76.8/100' in result[1]['answer']
