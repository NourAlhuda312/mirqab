"""Owned TEST_COMPLETION fixtures on real OSM junctions; no existing reports edited."""
from copy import deepcopy
from itertools import permutations
import json,os
from pathlib import Path
from uuid import uuid4
import psycopg
from psycopg.rows import dict_row
import pytest
from shared.validation import ROOT,validate
from tests.integration_completion import live,post
from tests.integration_reviews import headers

@pytest.fixture(scope='module')
def tour(live):
 workspace=post(live,'/v1/workspace',{'dataset_version':live['records']['osm']['version']},'WorkspaceResult')
 network=next(n for n in workspace['networks'] if n['network_version'].startswith('osm-maintenance-v1-'))
 with psycopg.connect(live['state']['app_dsn'],row_factory=dict_row) as c:
  way=c.execute("""select e.asset_id from geofix.network_edge e join geofix.study_area b on b.dataset_id='osm'
   where e.network_version=%s and e.mode='pedestrian' and e.cost_m>=0 and e.reverse_cost_m>=0
   and ST_Covers(b.geom,e.geom) group by e.asset_id having count(*)>=3 order by count(*) desc,e.asset_id limit 1""",(network['network_version'],)).fetchone()
  points=c.execute("""select distinct v.vertex_id,ST_Y(v.geom) latitude,ST_X(v.geom) longitude from geofix.network_vertex v
    join geofix.network_edge e on e.network_version=v.network_version and (v.vertex_id=e.source_vertex or v.vertex_id=e.target_vertex)
    join geofix.study_area b on b.dataset_id='osm' where e.network_version=%s and e.asset_id=%s and e.mode='pedestrian'
    and ST_Covers(b.geom,v.geom) order by latitude,longitude""",(network['network_version'],way['asset_id'])).fetchall()
 points=[points[0],points[len(points)//2],points[-1]]
 assert len(points)==3
 def create(point,condition=.5,approve=True,category='Pothole'):
  value=deepcopy(json.loads((ROOT/'tests/fixtures/requests.json').read_text(encoding='utf-8'))['create_observation'])
  identifier='TEST_COMPLETION_'+uuid4().hex;live['submitted'].append(identifier)
  value.update(observation_id=identifier,dataset_id='field-notes',dataset_version=live['records']['field-notes']['version'],source_id='FIELD-NOTES',
    source_locator='TEST_ONLY_OSM_JUNCTION_TOUR',category_raw=category,asset_id=None,latitude=point['latitude'],longitude=point['longitude'],
    road_name_raw='TEST_ONLY_TOUR_STREET',verification_status='unreviewed_field_observation',georeference_status='candidate',raw_payload={'entry_mode':'public_report','description':'TEST_ONLY_TOUR_FIXTURE'})
  post(live,'/v1/observations',value,'ObservationResult')
  if approve:
   decision=dict(decision_id=str(uuid4()),observation_id=identifier,decision='approved',reason='TEST_ONLY_ROUTING_CHECK_NOT_FIELD_SURVEY',
      location_checked=True,evidence_checked=True,duplicate_checked=True,evidence_summary='TEST_ONLY_OSM_NODE_REFERENCE',duplicate_of=None,
      latitude=point['latitude'],longitude=point['longitude'],condition=condition,exposure=.3,accessibility=.4)
   r=live['client'].post('/v1/reviews/decide',json=decision,headers=headers());assert r.status_code==200,r.text
  return identifier
 ids=[create(point,condition,category=category) for point,condition,category in zip(points,[.2,.9,.6],['Pothole','Cracking','Uneven paving'])]
 args=dict(dataset_version=workspace['dataset_version'],aoi_id=workspace['areas'][0]['aoi_id'],network_version=network['network_version'],
  observation_ids=ids,start_observation_id=ids[0],objective='distance',mode='pedestrian',return_to_start=False)
 return dict(live=live,args=args,points=points,create=create)

def test_actual_priority_vs_exact_distance_route_and_sources(tour):
 live=tour['live'];args=tour['args']
 shortest=post(live,'/v1/maintenance/tour',args,'TourResult')
 priority=post(live,'/v1/maintenance/tour',{**args,'objective':'priority'},'TourResult')
 assert shortest['status']==priority['status']=='completed'
 assert shortest['data']['total_distance_m']<=priority['data']['total_distance_m']+1e-6
 assert [s['observation_id'] for s in priority['data']['ordered_stops']]==[args['observation_ids'][0],args['observation_ids'][1],args['observation_ids'][2]]
 assert {s['observation_id'] for s in shortest['data']['ordered_stops']}==set(args['observation_ids'])
 assert {s['source_id'] for s in shortest['citations']}=={'OSM','FIELD-NOTES'}
 assert shortest['data']['total_distance_m']==pytest.approx(sum(l['distance_m'] for l in shortest['data']['legs']))
 assert shortest['data']['features']['features']
 # Independently compare every ordering using the existing pair route endpoint.
 costs={}
 vertex={s['observation_id']:s['vertex_id'] for s in shortest['data']['ordered_stops']}
 for left in args['observation_ids']:
  for right in args['observation_ids']:
   if left==right:costs[left,right]=0;continue
   pair=post(live,'/v1/analysis/route',dict(dataset_version=args['dataset_version'],network_version=args['network_version'],
      start_vertex_id=vertex[left],end_vertex_id=vertex[right],mode='pedestrian',cost_profile='distance_m'),'RouteResult')
   assert pair['status']=='completed';costs[left,right]=pair['data']['total_cost_m']
 totals=[sum(costs[a,b] for a,b in zip((args['start_observation_id'],)+p, p)) for p in permutations(args['observation_ids'][1:])]
 assert shortest['data']['total_distance_m']==pytest.approx(min(totals))
 closed=post(live,'/v1/maintenance/tour',{**args,'return_to_start':True},'TourResult')
 assert closed['status']=='completed';assert len(closed['data']['legs'])==3
 assert closed['data']['legs'][-1]['to_observation_id']==args['start_observation_id']

def test_pending_duplicates_and_invalid_start_rejected(tour):
 live=tour['live'];args=tour['args'];pending=tour['create'](tour['points'][0],approve=False)
 for changes in [dict(observation_ids=[args['observation_ids'][0],pending]),dict(observation_ids=[args['observation_ids'][0]]*2),dict(start_observation_id='TEST_UNKNOWN')]:
  assert live['client'].post('/v1/maintenance/tour',json={**args,**changes}).status_code==422

def test_coincident_graph_stops_have_zero_network_distance(tour):
 identifier=tour['create'](tour['points'][0]);first=tour['args']['observation_ids'][0]
 result=post(tour['live'],'/v1/maintenance/tour',{**tour['args'],'observation_ids':[first,identifier],'start_observation_id':first},'TourResult')
 assert result['status']=='completed';assert result['data']['total_distance_m']==0
 assert result['data']['features']['features']==[]
