"""Text reports have no point until a reviewer locates them inside the project."""
from tests.integration_reviews import decision, review
from tests.integration_completion import live, observation, post


def test_text_only_review(live):
    version = live['records']['field-notes']['version']
    report = observation(live)
    report.update(dataset_id='field-notes', dataset_version=version, source_id='FIELD-NOTES',
                  verification_status='unreviewed_field_observation', asset_id=None,
                  latitude=None, longitude=None, georeference_status='unlocated',
                  road_name_raw='شارع تجريبي', raw_payload={'entry_mode':'public_report',
                  'location_method':'text', 'description':'TEST_COMPLETION_LOCATION'})
    for patch in ({'road_name_raw':' '}, {'latitude':0,'longitude':0},
                  {'raw_payload':{'entry_mode':'public_report'}}):
        assert live['client'].post('/v1/observations',json={**report,**patch}).status_code==422
    post(live,'/v1/observations',report,'ObservationResult')
    def visible():
        workspace = post(live,'/v1/workspace',{'dataset_version':version},'WorkspaceResult')
        return [p for p in workspace['pending_reports'] if p['observation_id']==report['observation_id']]
    assert not visible()
    review(live, decision(report),422)
    review(live, decision(report,latitude=0,longitude=0),422)
    box=live['workspace']['areas'][0]['bounds']
    point=[(a+b)/2 for a,b in zip(*box)]
    review(live,decision(report,latitude=point[0],longitude=point[1]))
    pin,=visible()
    assert pin['review_state']=='approved' and [pin['latitude'],pin['longitude']]==point
