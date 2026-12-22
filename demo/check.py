"""Run the installed demo's smoke checks without creating reports."""
from pathlib import Path
import json
import os
import urllib.request
import urllib.error

ROOT = Path(__file__).resolve().parents[1]


def check(base, key):
    def call(path, body=None, auth=False):
        req=urllib.request.Request(base+path, data=json.dumps(body).encode() if body is not None else None,
                                   headers={'Content-Type':'application/json'})
        if auth:
            req.add_header('Authorization','Bearer '+key)
        with urllib.request.urlopen(req,timeout=50) as resp:
            return json.load(resp)
    with urllib.request.urlopen(base+'/',timeout=10) as resp:
        assert b'id="root"' in resp.read()
    assert call('/readyz')['database_connected']
    catalog={r['dataset_id']:r for r in call('/v1/datasets')['datasets']}
    assert catalog['history']['record_count']==146 and catalog['osm']['record_count']==962
    def workspace(dataset):
        return call('/v1/workspace',dict(dataset_version=catalog[dataset]['version']))
    sim=workspace('simulation')
    assert len(sim['observations'])==18
    scope=dict(dataset_version=sim['dataset_version'],aoi_id=sim['areas'][0]['aoi_id'],include_historical=False)
    for radius,count in [(100,5),(200,9),(300,11)]:
        result=call('/v1/issues/nearby',dict(**scope,observation_id='SIM_OBS_001',radius_m=radius))
        assert len(result['data']['features']['features'])==count
    print('PASS web, database, history, OSM, 18 simulated observations and 5/9/11 nearby')
    try:
        call('/v1/reviews/list',dict(state='all',limit=100))
    except urllib.error.HTTPError as e:
        assert e.code==401
    else:
        raise AssertionError('The review API did not require authentication')
    assert call('/v1/reviews/list',dict(state='all',limit=100),True)['reviewer_name']
    fixture=json.loads((ROOT/'data/simulation/maintenance-tour-demo-v1.json').read_text(encoding='utf8'))
    ids=[r['observation_id'] for r in fixture['reports']]
    result=call('/v1/chat/query',dict(**scope,question='Why priority?',language='en',
        map_context=dict(include_reviewed=True,include_simulation=False,include_pending=False,report_id=ids[1])))
    assert '85' in result['data']['answer'] and result['citations']
    # Rafidia includes A, D and the still-pending G. Pending reports cannot win.
    test_street=fixture['reports'][0]['street']
    scoped=dict(include_reviewed=True,include_simulation=False,include_pending=True,street=test_street)
    area=call('/v1/chat/query',dict(**scope,question='وين الأولوية وليش؟',language='ar',map_context=scoped))
    first=area['data']['features']['features'][0]
    assert first['id']==fixture['extra_reports'][0]['observation_id']
    assert first['properties']['priority_rank']==1 and first['properties']['priority_score']==75
    assert area['data']['presentation']['kind']=='priority' and test_street in area['data']['presentation']['summary']
    print('PASS Rafidia scoped priority, feature ID, explanation and score')
    corpus='historical-package-'+catalog['history']['version'][:16]
    result=call('/v1/evidence/search',dict(corpus_version=corpus,question='PCI',top_k=3,language='en'))
    assert result['data']['passages'] and all(x['evidence_class'].startswith('historical') for x in result['citations'])
    print('PASS reviewer protection, selected-report assistant, cited historical evidence')
    for objective,metres,order in [('priority',2643,ids),('distance',1676,[ids[0],ids[2],ids[1]])]:
        result=call('/v1/maintenance/tour',dict(dataset_version=catalog['osm']['version'],
            aoi_id=fixture['aoi_id'],network_version=fixture['network_version'],observation_ids=ids,
            start_observation_id=ids[0],mode='pedestrian',return_to_start=False,objective=objective))
        assert result['status']=='completed' and round(result['data']['total_distance_m'])==metres
        assert [s['observation_id'] for s in result['data']['ordered_stops']]==order
        assert any('TEST ONLY' in w for w in result['warnings'])
        print('PASS',objective,metres,'metres')


if __name__=='__main__':
    location=ROOT/'.mirqab/keys' if os.name=='nt' else Path('/keys')
    port=os.getenv('MIRQAB_PORT','5197')
    if os.name=='nt' and 'MIRQAB_PORT' not in os.environ and (ROOT/'.mirqab/web-port.txt').is_file():
        port=str(int((ROOT/'.mirqab/web-port.txt').read_text().strip()))
    check('http://127.0.0.1:'+port,(location/'reviewer.txt').read_text().strip())
