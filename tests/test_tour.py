from itertools import permutations
import math
import pytest
from routing.tour import order_stops
from routing.profile import modes
from shared.domain import DomainError

def test_exact_directed_order_matches_exhaustive_open_and_roundtrip():
 stops=[{'observation_id':x,'score':s} for x,s in [('a',.1),('b',.9),('c',.6),('d',.5)]]
 costs={(a,b):(0 if a==b else ((ord(a)*7+ord(b)*11)%13)+1) for a in 'abcd' for b in 'abcd'}
 for closed in [False,True]:
  paths=[('a',)+p for p in permutations('bcd')]
  def total(p):
   q=p+(('a',) if closed else ());return sum(costs[x,y] for x,y in zip(q,q[1:]))
  expected=min(paths,key=lambda p:(total(p),p))
  assert order_stops(stops,costs,'a','distance',closed)==list(expected)
 assert order_stops(stops,costs,'a','priority')==['a','b','c','d']

def test_unreachable_direction_and_zero_distance_are_not_fabricated():
 stops=[{'observation_id':x,'score':1} for x in 'abc']
 costs={('a','b'):0,('b','c'):5,('a','c'):1}
 assert order_stops(stops,costs,'a','distance')==['a','b','c']
 assert order_stops(stops,costs,'a','distance',True) is None
 with pytest.raises(DomainError):order_stops(stops,costs,'unknown','distance')

def test_profile_uses_mode_specific_access_and_oneway_not_blanket_bidirectional():
 assert ('vehicle','forward') in modes({'highway':'residential','oneway':'yes'})
 assert ('pedestrian','both') in modes({'highway':'residential','oneway':'yes'})
 assert modes({'highway':'residential','access':'private'})==[]
 assert ('pedestrian','both') in modes({'highway':'footway'})
 assert not any(mode=='vehicle' for mode,_ in modes({'highway':'footway'}))
 assert modes({'highway':'residential','access:conditional':'no @ night'})==[]
 assert ('vehicle','reverse') in modes({'highway':'residential','oneway':'-1'})
