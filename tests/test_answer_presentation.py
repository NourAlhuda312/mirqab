import asyncio
from copy import deepcopy
import pytest
from ai_engine.narrative import packet,explain
from ai_engine.map_chat import answer
from tests.test_narrative import case

@pytest.mark.parametrize('language',['ar','en'])
def test_priority_card_matches_calculation_and_keeps_comparison_boundary(language):
    rows,a=case(language);a['question']='ليش هاي الأولوية؟' if language=='ar' else 'Why this priority?'
    card=packet(rows,a)['presentation']
    assert card['status_kind']=='reviewed'
    assert card['metrics'][0]['value']=='76.8/100'
    assert card['metrics'][1]['value']=='1/1'
    assert [x['contribution'] for x in card['factors']]==pytest.approx([39,18,19.75])
    assert sum(x['contribution'] for x in card['factors'])==pytest.approx(76.75)
    assert ('واحدة' if language=='ar' else 'Only one') in card['caveat']
    a['question']=card['suggested_questions'][0]
    followup=packet(rows,a)
    assert a['question'] not in followup['presentation']['suggested_questions']
    assert followup['followup'] and 'calculation' in followup['mandatory']
    assert followup['presentation']['summary']!=card['summary']
    assert '39.0 + 18.0 + 19.8' in followup['presentation']['summary']

def test_pending_card_never_displays_a_score_or_approved_status():
    rows,a=case(pending=True);a['question']='Why priority?'
    card=packet(rows,a)['presentation']
    assert card['status_kind']=='pending'
    assert not card['factors'] and not card['metrics']
    assert 'no calculated' in card['caveat']

def test_provider_changes_neither_visual_facts_nor_sources(monkeypatch):
    monkeypatch.setenv('MIRQAB_CHAT_MODE','groq');monkeypatch.setenv('GROQ_API_KEY','TEST_ONLY_KEY');monkeypatch.setenv('GROQ_MODEL','TEST_ONLY_MODEL')
    rows,a=case();a['question']='Why this priority?';base=answer(rows,a);before=deepcopy(base)
    async def planner(_a,_p):return {'paragraph_ids':['reason'],'detail':'plain'}
    result=asyncio.run(explain(rows,a,base,planner))
    assert result[1]['presentation']==packet(rows,a)['presentation']
    assert result[2]==before[2] and result[1]['features']==before[1]['features']
    assert base==before
