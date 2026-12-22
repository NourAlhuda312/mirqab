"""Build a new graph from existing OSM ways on the explicitly owned local runtime."""
import argparse,json,hashlib
from pathlib import Path
import psycopg
from psycopg.conninfo import conninfo_to_dict
from routing.build import build
from routing.profile import modes

def main():
    p=argparse.ArgumentParser();p.add_argument('--runtime',type=Path,required=True);a=p.parse_args()
    state=json.loads((a.runtime/'state.private.json').read_text(encoding='utf-8'));marker=json.loads((a.runtime/'owned-runtime.json').read_text(encoding='utf-8'));info=conninfo_to_dict(state['owner_dsn'])
    if state['purpose']!='mirqab-completion-demo' or marker['marker']!=state['marker'] or info['host']!='127.0.0.1' or info['dbname']!='mirqab_completion_demo':raise ValueError('Not the owned runtime')
    with psycopg.connect(state['owner_dsn']) as c:
        if str(c.execute('select system_identifier from pg_control_system()').fetchone()[0])!=state['system_identifier']:raise ValueError('Cluster identity changed')
        version=c.execute("select version from geofix.dataset where dataset_id='osm'").fetchone()[0]
        network='osm-maintenance-v1-'+hashlib.sha256((version+':conservative-profile-v1').encode()).hexdigest()[:16]
        if not c.execute('select 1 from geofix.network_review where network_version=%s',(network,)).fetchone():
            rows=c.execute("select asset_id,raw_payload,ST_NPoints(geom) from geofix.asset where dataset_id='osm' and asset_type in ('road','sidewalk') and geometry_state='verified' and GeometryType(geom)='LINESTRING' order by asset_id").fetchall()
            segments=[]
            for asset,payload,npoints in rows:
                if len(payload.get('nodes',[]))!=npoints:raise ValueError('OSM node/geometry mismatch')
                for mode,direction in modes(payload.get('tags',{})):
                    for index in range(npoints-1):
                        if payload['nodes'][index]==payload['nodes'][index+1]:continue
                        segments.append(dict(asset=asset,index=index,mode=mode,direction=direction,
                            evidence='OSM tags conservative profile v1; missing access is assumed nominally permitted; turn restrictions/field closures not certified'))
            build(c,'osm',network,'automated-OSM-tag-profile-not-field-verification',segments)
        counts=c.execute('select count(*),count(distinct asset_id) from geofix.network_edge where network_version=%s',(network,)).fetchone()
    print(json.dumps({'network_version':network,'edges':counts[0],'ways':counts[1],'field_verified':False}))

if __name__=='__main__':main()
