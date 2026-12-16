from copy import deepcopy
import pytest
from ai_engine.map_chat import answer, resolve
from shared.domain import DomainError
from shared.validation import validate

def row(key, pending=False, **extra):
    return dict(id=key,asset_id='asset-'+key,category='Pothole',street='Test street',
                latitude=32.22,longitude=35.23,evidence_class='unreviewed_field_observation' if pending else 'synthetic_test_only',
                condition=.9,exposure=.6,accessibility=.5,evidence_id=key,
                source_id='FIELD-NOTES' if pending else 'SIMULATION',source_title='Test source',
                source_url=None,locator=key,publication_year=2026,observation_period_raw=None,description=None,**extra)

def args(**scope):
    return dict(language='en',include_historical=False,question='Why priority?',map_context=dict(include_simulation=True,include_pending=True,**scope))

def test_pending_report_never_gets_generated_priority():
    result=answer([row('a'),row('new',True)],args(report_id='new'))
    assert 'pending review' in result[1]['answer']
    assert 'No repair priority' in result[1]['answer']
    assert 'Score calculation' not in result[1]['answer']
    assert result[2][0]['evidence_class']=='unreviewed_field_observation'

def test_selected_priority_explains_actual_components_and_filtered_rank():
    first=row('a');second=row('b');second['condition']=.2
    result=answer([first,second],args(report_id='a'))
    assert 'rank 1 of 2' in result[1]['answer']
    assert 'Score calculation' in result[1]['answer']
    assert '45.0/100' in result[1]['answer']
    assert 'generated' in result[1]['answer']
    assert [f['id'] for f in result[1]['features']['features']]==['a','b']

class DB:
    def __init__(self,rows):self.rows=rows
    def execute(self,*args):self.sql=args[0];return self
    def fetchall(self):return [] if 'pending_observation' in self.sql else deepcopy(self.rows)

def test_street_category_area_and_hidden_layers_enforced_server_side():
    db=DB([row('a')])
    a=args(street='Other street');a.update(dataset_version='v',aoi_id='a')
    assert resolve(db,a,'simulation')==[]
    a['map_context'].update(street='Test street',include_pending=False,category='Pothole',bounds=[35.22,32.21,35.24,32.23])
    assert len(resolve(db,a,'simulation'))==1
    a['map_context']['category']='Cracking'
    assert resolve(db,a,'simulation')==[]
    a['map_context'].update(category='Pothole',bounds=[35.24,32.21,35.25,32.23])
    assert resolve(db,a,'simulation')==[]
    a['map_context'].update(include_simulation=False,include_reviewed=False)
    assert resolve(db,a,'simulation')==[]

def test_rejects_forged_selected_report_and_reversed_bounds():
    a=args(report_id='forged');a['aoi_id']='a'
    with pytest.raises(DomainError):resolve(DB([row('a')]),a,'simulation')
    a['map_context']={'bounds':[35.3,32.2,35.1,32.3]}
    with pytest.raises(DomainError):resolve(DB([]),a,'simulation')

def test_arabic_and_no_results_no_invented_priority():
    a=args();a['language']='ar';a['question']='شو أولوية الصيانة؟'
    result=answer([],a)
    assert result[0]=='insufficient_evidence'
    assert 'لا توجد' in result[1]['answer']
    result=answer([row('a')],a)
    assert 'حاجة الحالة للصيانة' in result[1]['answer']
    for citation in result[2]:validate('Citation',citation)

def test_reviewed_priority_uses_reviewer_factors_without_mixing_simulation():
    approved=row('approved');approved.update(evidence_class='reviewed_report_not_field_verified',reviewer_name='TEST_REVIEWER',reviewed_at='2026-12-16T00:00:00Z')
    result=answer([row('simulation'),approved],args(report_id='approved'))
    assert 'rank 1 of 1' in result[1]['answer']
    assert 'administratively approved by TEST_REVIEWER' in result[1]['answer']
    assert 'reviewer-entered' in result[1]['answer']
    assert 'are generated' not in result[1]['answer']
    assert result[2][0]['evidence_class']=='reviewed_report_not_field_verified'
