"""Rehearse the labelled public report flow using a disposable owned fixture."""
from tests.integration_completion import live, map_chat, observation, post
from tests.integration_reviews import decision, review


def test_presentation_report_remains_synthetic_through_review_and_explanation(live):
    point = live['workspace']['observations'][0]
    field_version = live['records']['field-notes']['version']
    value = observation(live)
    value.update(
        dataset_id='field-notes', dataset_version=field_version, source_id='FIELD-NOTES',
        source_locator='Presentation test only', road_name_raw='TEST ONLY DOCTOR REHEARSAL',
        verification_status='synthetic_test_only', georeference_status='candidate',
        latitude=point['latitude'], longitude=point['longitude'], category_raw='Pothole',
        raw_payload={'entry_mode': 'public_report', 'test_only': True,
                     'description': 'Synthetic rehearsal only', 'evidence_origin': 'simulation'},
    )
    unmarked = {**value, 'raw_payload': {'entry_mode': 'public_report'}}
    assert live['client'].post('/v1/observations', json=unmarked).status_code == 422
    receipt = post(live, '/v1/observations', value, 'ObservationResult')
    assert receipt['state'] == 'pending_review'
    q = map_chat(live, report_id=value['observation_id'], street=value['road_name_raw'],
                 include_simulation=False, include_pending=True, include_reviewed=True)
    q.update(language='ar', question='ليش هاي الأولوية؟')
    pending = post(live, '/v1/chat/query', q, 'ChatResult')
    assert pending['data']['presentation']['status_kind'] == 'pending'
    assert not pending['data']['presentation']['factors']
    saved = review(live, decision(value, condition=.8, exposure=.6, accessibility=.8))
    assert saved['report']['state'] == 'approved'
    workspace = post(live, '/v1/workspace', {'dataset_version': field_version}, 'WorkspaceResult')
    row = next(r for r in workspace['pending_reports'] if r['observation_id'] == value['observation_id'])
    assert row['review_state'] == 'approved' and row['test_only'] is True
    approved = post(live, '/v1/chat/query', q, 'ChatResult')
    card = approved['data']['presentation']
    assert card['status_kind'] == 'simulation' and card['status_label'] == 'معتمد للاختبار'
    assert card['metrics'][0]['value'] == '75.0/100'
    assert approved['citations'][0]['evidence_class'] == 'synthetic_test_only'
    followup = post(live, '/v1/chat/query', {
        **q, 'question': 'كيف انحسبت الدرجة؟', 'previous_questions': [q['question']],
    }, 'ChatResult')
    assert '40.0 + 15.0 + 20.0' in followup['data']['presentation']['summary']
    assert followup['citations'] == approved['citations']
