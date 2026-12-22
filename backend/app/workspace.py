"""Read only metadata needed to bind the existing UI to actual service scope."""
from shared.domain import DomainError


def describe(c,a):
    dataset=c.execute('select dataset_id,version,state from geofix.dataset where version=%s',(a['dataset_version'],)).fetchone()
    if not dataset:
        raise DomainError('NOT_FOUND','Unknown dataset snapshot')
    key=dataset['dataset_id']
    areas=c.execute("""select aoi_id,version,coalesce(parameters->>'label',aoi_id) label,
      json_build_array(json_build_array(ST_YMin(Box3D(geom)),ST_XMin(Box3D(geom))),
                       json_build_array(ST_YMax(Box3D(geom)),ST_XMax(Box3D(geom)))) bounds
      from geofix.study_area where dataset_id=%s and state='reviewed' order by aoi_id limit 20""",(key,)).fetchall()
    networks=c.execute("""select network_version,array(select distinct mode from geofix.network_edge e
      where e.network_version=r.network_version order by mode) modes
      from geofix.network_review r where dataset_id=%s order by network_version limit 10""",(key,)).fetchall()
    for network in networks:
        network['vertices']=c.execute("""select vertex_id,ST_Y(geom) latitude,ST_X(geom) longitude
          from geofix.network_vertex where dataset_id=%s and network_version=%s order by vertex_id limit 200""",(key,network['network_version'])).fetchall()
    observations=c.execute("""select observation_id,asset_id,source_id,category_raw,severity,
      (select name_raw from geofix.asset x where x.dataset_id=o.dataset_id and x.asset_id=o.asset_id) street,
      verification_status,latitude,longitude,source_station_raw,source_direction_raw,
      source_x,source_y,source_crs_raw,source_date_raw
      from geofix.observation o where dataset_id=%s order by observation_id limit 200""",(key,)).fetchall()
    assessments=c.execute("""select assessment_id,source_id,road_name_raw,source_direction_raw,
      source_station_raw,chainage_start_m::float8,chainage_end_m::float8,pci::float8,
      priority_index::float8,grain,method_version,source_locator,source_date_raw
      from geofix.historical_assessment where dataset_id=%s order by assessment_id limit 200""",(key,)).fetchall()
    counts=c.execute("""select
      (select count(*) from geofix.asset where dataset_id=%s) assets,
      (select count(*) from geofix.observation where dataset_id=%s) observations,
      (select count(*) from geofix.pending_observation where dataset_id=%s) pending,
      (select count(*) from geofix.historical_assessment where dataset_id=%s) historical_assessments""",(key,key,key,key)).fetchone()
    pending=c.execute("""select p.observation_id,coalesce(r.decision,'pending_review') review_state,payload->>'category_raw' category,
      payload->>'road_name_raw' street,coalesce(r.latitude,(payload->>'latitude')::float8) latitude,
      coalesce(r.longitude,(payload->>'longitude')::float8) longitude,
      payload#>>'{raw_payload,description}' description,
      payload#>>'{raw_payload,nearby_landmark}' landmark,
      coalesce(payload->>'verification_status'='synthetic_test_only',false) test_only
      from geofix.pending_observation p left join geofix.report_review r using(observation_id) where p.dataset_id=%s
      and coalesce(r.latitude,(payload->>'latitude')::float8) is not null
      and coalesce(r.longitude,(payload->>'longitude')::float8) is not null
      and r.decision is distinct from 'rejected'
      order by p.submitted_at desc, p.observation_id limit 500""",(key,)).fetchall()
    streets=[row['name_raw'] for row in c.execute("""select distinct name_raw from geofix.asset
      where dataset_id='osm' and asset_type in ('road','sidewalk') and name_raw is not null
      and btrim(name_raw)<>'' order by name_raw limit 300""").fetchall()]
    return dict(dataset_id=key,dataset_version=dataset['version'],areas=areas,
                networks=networks,observations=observations,assessments=assessments,counts=counts,
                pending_reports=pending,street_names=streets,
                warnings=['SIMULATION: generated conditions; no field survey.'] if dataset['state']=='simulation' else [])
