"""Append-only report decisions. Approval is not a field-survey certificate."""
from uuid import uuid4
import psycopg
from psycopg.types.json import Jsonb
from backend.app.review_identity import reviewer_identity
from shared.domain import DomainError

RECORD_SQL="""select p.observation_id,p.dataset_id,p.source_id,p.payload,p.submitted_at,
 r.decision_id,r.decision,r.reviewer_name,r.decided_at,r.reason,r.location_checked,
 r.evidence_checked,r.duplicate_checked,r.evidence_summary,r.duplicate_of,
 r.latitude reviewed_latitude,r.longitude reviewed_longitude,
 r.condition,r.exposure,r.accessibility
 from geofix.pending_observation p left join geofix.report_review r using(observation_id)
 where p.dataset_id='field-notes'"""

def record(row):
    p=row['payload']
    review=None
    if row['decision']:
        review={k:row[k] for k in ['decision','reviewer_name','reason','location_checked','evidence_checked','duplicate_checked','evidence_summary','duplicate_of','condition','exposure','accessibility']}
        review.update(decision_id=str(row['decision_id']),decided_at=row['decided_at'].isoformat(),latitude=row['reviewed_latitude'],longitude=row['reviewed_longitude'])
    return dict(observation_id=row['observation_id'],source_id=row['source_id'],
        category=p.get('category_raw') or 'Other',street=p.get('road_name_raw'),
        latitude=p.get('latitude'),longitude=p.get('longitude'),
        description=p.get('raw_payload',{}).get('description'),landmark=p.get('raw_payload',{}).get('nearby_landmark'),
        source_locator=p.get('source_locator'),submitted_at=row['submitted_at'].isoformat(),
        state=row['decision'] or 'pending_review',review=review)

def decide(c,a,name):
    # Serialize decisions for one report; do not grant UPDATE on original reports.
    c.execute('select pg_advisory_xact_lock(hashtextextended(%s,0))',(a['observation_id'],))
    row=c.execute(RECORD_SQL+' and p.observation_id=%s',(a['observation_id'],)).fetchone()
    if not row:
        raise DomainError('NOT_FOUND')
    existing=c.execute('select request_payload,reviewer_name from geofix.report_review where observation_id=%s',(a['observation_id'],)).fetchone()
    if existing:
        if existing['request_payload']==a and existing['reviewer_name']==name:return record(row)
        raise DomainError('CONFLICT','A final decision already exists')
    if not a['reason'].strip():raise DomainError('INVALID_ARGUMENT')
    if a['duplicate_of'] and (a['duplicate_of']==a['observation_id'] or not c.execute(
        "select 1 from geofix.pending_observation where observation_id=%s and dataset_id='field-notes'",(a['duplicate_of'],)).fetchone()):
        raise DomainError('INVALID_ARGUMENT')
    if (a['latitude'] is None)!=(a['longitude'] is None):raise DomainError('INVALID_ARGUMENT')
    if a['decision']=='approved':
        if not all(a[k] for k in ['location_checked','evidence_checked','duplicate_checked']) or not a['evidence_summary'].strip() or a['duplicate_of'] or any(a[k] is None for k in ['latitude','longitude','condition','exposure','accessibility']):
            raise DomainError('INVALID_ARGUMENT','Approval needs complete review checks')
    if a['latitude'] is not None and not c.execute("""select 1 from geofix.study_area where dataset_id='osm'
        and state='reviewed' and ST_Covers(geom,ST_SetSRID(ST_Point(%s,%s),4326))""",(a['longitude'],a['latitude'])).fetchone():
        raise DomainError('INVALID_ARGUMENT','Reviewed point outside project')
    columns=['decision_id','observation_id','decision','reason','location_checked','evidence_checked','duplicate_checked','evidence_summary','duplicate_of','latitude','longitude','condition','exposure','accessibility']
    try:
        c.execute('insert into geofix.report_review('+','.join(columns)+',reviewer_name,request_payload) values ('+','.join(['%s']*(len(columns)+2))+')',
                  tuple(a[k] for k in columns)+(name,Jsonb(a)))
    except psycopg.IntegrityError:
        raise DomainError('CONFLICT','Decision identifier already used') from None
    return record(c.execute(RECORD_SQL+' and p.observation_id=%s',(a['observation_id'],)).fetchone())

def execute(c,op,a):
    name=reviewer_identity.get()
    if not name:raise DomainError('AUTH_REQUIRED')
    result={'request_id':str(uuid4()),'reviewer_name':name}
    if op=='list_report_reviews':
        condition='' if a['state']=='all' else " and coalesce(r.decision,'pending_review')=%s"
        params=() if a['state']=='all' else (a['state'],)
        rows=c.execute(RECORD_SQL+condition+' order by p.submitted_at desc,p.observation_id limit %s',params+(a['limit']+1,)).fetchall()
        return dict(**result,reports=[record(r) for r in rows[:a['limit']]],has_more=len(rows)>a['limit'])
    if op=='decide_report_review':
        return dict(**result,report=decide(c,a,name))
    row=c.execute(RECORD_SQL+' and p.observation_id=%s',(a['observation_id'],)).fetchone()
    if not row:raise DomainError('NOT_FOUND')
    p=row['payload'];candidates=[]
    lat=a.get('latitude',p.get('latitude'));lon=a.get('longitude',p.get('longitude'))
    if (lat is None)!=(lon is None):raise DomainError('INVALID_ARGUMENT')
    if lat is not None and lon is not None:
        candidates=c.execute("""select p.observation_id,p.payload->>'category_raw' category,
          p.payload#>>'{raw_payload,description}' description,p.submitted_at,
          p.payload->>'road_name_raw' street,coalesce(r.decision,'pending_review') state,
          ST_Distance(ST_SetSRID(ST_Point(coalesce(r.longitude,(p.payload->>'longitude')::float8),coalesce(r.latitude,(p.payload->>'latitude')::float8)),4326)::geography,
            ST_SetSRID(ST_Point(%s,%s),4326)::geography) distance_m
          from geofix.pending_observation p left join geofix.report_review r using(observation_id)
          where p.dataset_id='field-notes' and p.observation_id<>%s and ST_DWithin(
          ST_SetSRID(ST_Point(coalesce(r.longitude,(p.payload->>'longitude')::float8),coalesce(r.latitude,(p.payload->>'latitude')::float8)),4326)::geography,
          ST_SetSRID(ST_Point(%s,%s),4326)::geography,30) order by distance_m,p.observation_id limit 20""",
          (lon,lat,a['observation_id'],lon,lat)).fetchall()
        for candidate in candidates:candidate['submitted_at']=candidate['submitted_at'].isoformat()
    area=c.execute("""select json_build_array(json_build_array(ST_YMin(Box3D(geom)),ST_XMin(Box3D(geom))),
          json_build_array(ST_YMax(Box3D(geom)),ST_XMax(Box3D(geom)))) bounds from geofix.study_area
          where dataset_id='osm' and state='reviewed' order by aoi_id limit 1""").fetchone()
    return dict(**result,report=record(row),duplicate_candidates=candidates,bounds=area['bounds'] if area else None)
