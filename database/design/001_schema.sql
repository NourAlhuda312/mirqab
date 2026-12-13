-- REVIEW-ONLY design candidate. NOT a migration; NOT applied by Compose.
-- Requires reviewed extension initialization and an empty disposable database.
CREATE SCHEMA IF NOT EXISTS geofix;

CREATE TABLE geofix.source_document (
  source_id text PRIMARY KEY,
  title text NOT NULL,
  source_url text,
  sha256 text CHECK (sha256 IS NULL OR sha256 ~ '^[a-f0-9]{64}$'),
  source_kind text NOT NULL CHECK (source_kind IN ('research','course','osm','field','municipal','pcbs','policy')),
  license_status text NOT NULL,
  publication_year integer,
  retrieved_at timestamptz,
  date_metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE geofix.dataset (
  dataset_id text PRIMARY KEY,
  version text NOT NULL,
  label text NOT NULL,
  state text NOT NULL CHECK (state IN ('not_acquired','provisional','historical','verified_current')),
  manifest_sha256 text CHECK (manifest_sha256 IS NULL OR manifest_sha256 ~ '^[a-f0-9]{64}$'),
  record_count bigint CHECK (record_count IS NULL OR record_count >= 0),
  accepted_at timestamptz,
  accepted_by text,
  UNIQUE (dataset_id, version)
);

CREATE TABLE geofix.staging_record (
  staging_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  source_id text NOT NULL REFERENCES geofix.source_document(source_id),
  source_locator text NOT NULL,
  source_row_order integer CHECK (source_row_order IS NULL OR source_row_order >= 0),
  raw_payload jsonb NOT NULL,
  validation_state text NOT NULL CHECK (validation_state IN ('unreviewed','quarantined','accepted')),
  validation_notes jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE geofix.study_area (
  aoi_id text PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  version text NOT NULL,
  state text NOT NULL CHECK (state IN ('provisional','reviewed')),
  parameters jsonb NOT NULL,
  geom geometry(MultiPolygon,4326) NOT NULL,
  CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom))
);
CREATE INDEX study_area_geom_gix ON geofix.study_area USING gist(geom);

CREATE TABLE geofix.asset (
  asset_id text PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  source_id text NOT NULL REFERENCES geofix.source_document(source_id),
  asset_type text NOT NULL CHECK (asset_type IN ('road','sidewalk','campus','facility')),
  osm_type text CHECK (osm_type IS NULL OR osm_type IN ('node','way','relation')),
  osm_id bigint,
  name_raw text,
  geometry_state text NOT NULL CHECK (geometry_state IN ('candidate','verified')),
  geom geometry(Geometry,4326) NOT NULL,
  raw_payload jsonb NOT NULL,
  CHECK ((osm_type IS NULL) = (osm_id IS NULL)),
  CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom)),
  CHECK ((asset_type IN ('road','sidewalk') AND GeometryType(geom) IN ('LINESTRING','MULTILINESTRING'))
      OR (asset_type='campus' AND GeometryType(geom) IN ('POLYGON','MULTIPOLYGON'))
      OR asset_type='facility')
);
CREATE INDEX asset_geom_gix ON geofix.asset USING gist(geom);
CREATE UNIQUE INDEX asset_osm_snapshot_uidx ON geofix.asset(dataset_id,osm_type,osm_id) WHERE osm_id IS NOT NULL;

CREATE TABLE geofix.route_reference (
  route_reference_id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES geofix.source_document(source_id),
  asset_id text REFERENCES geofix.asset(asset_id),
  source_route_id text NOT NULL,
  origin_description text,
  increasing_direction_description text,
  source_direction_dictionary jsonb NOT NULL DEFAULT '{}'::jsonb,
  crosswalk_state text NOT NULL CHECK (crosswalk_state IN ('unmatched','candidate','reviewed')),
  reviewed_by text,
  reviewed_at timestamptz,
  CHECK (crosswalk_state <> 'reviewed' OR (asset_id IS NOT NULL AND origin_description IS NOT NULL AND increasing_direction_description IS NOT NULL AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);

CREATE TABLE geofix.historical_assessment (
  assessment_id text PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  source_id text NOT NULL REFERENCES geofix.source_document(source_id),
  route_reference_id text REFERENCES geofix.route_reference(route_reference_id),
  source_locator text NOT NULL,
  source_record_id text NOT NULL,
  source_row_order integer,
  road_name_raw text,
  source_direction_raw text NOT NULL,
  source_station_raw text,
  chainage_start_m numeric CHECK (chainage_start_m IS NULL OR chainage_start_m >= 0),
  chainage_end_m numeric,
  grain text NOT NULL CHECK (grain IN ('network_direction','section_direction')),
  source_assessment_level_raw text NOT NULL,
  pci numeric CHECK (pci IS NULL OR pci BETWEEN 0 AND 100),
  priority_index numeric,
  source_rank integer CHECK (source_rank IS NULL OR source_rank > 0),
  source_rating_raw text,
  treatment_raw text,
  method_version text NOT NULL,
  observation_date date,
  source_date_raw text,
  date_precision text NOT NULL CHECK (date_precision IN ('day','month','interval','unknown')),
  report_year integer,
  publication_year integer,
  raw_payload jsonb NOT NULL,
  CHECK ((chainage_start_m IS NULL) = (chainage_end_m IS NULL)),
  CHECK (chainage_end_m IS NULL OR chainage_end_m > chainage_start_m)
);

CREATE TABLE geofix.observation (
  observation_id text PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  source_id text NOT NULL REFERENCES geofix.source_document(source_id),
  asset_id text REFERENCES geofix.asset(asset_id),
  route_reference_id text REFERENCES geofix.route_reference(route_reference_id),
  source_record_id text,
  source_locator text NOT NULL,
  source_row_order integer,
  category_raw text,
  severity text CHECK (severity IS NULL OR severity IN ('low','medium','high')),
  source_station_raw text,
  source_direction_raw text,
  chainage_start_m numeric CHECK (chainage_start_m IS NULL OR chainage_start_m >= 0),
  chainage_end_m numeric,
  source_x double precision,
  source_y double precision,
  source_crs_raw text,
  latitude double precision CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude double precision CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  geom geometry(Point,4326) GENERATED ALWAYS AS
    (CASE WHEN latitude IS NOT NULL AND longitude IS NOT NULL THEN ST_SetSRID(ST_MakePoint(longitude,latitude),4326) END) STORED,
  georeference_status text NOT NULL CHECK (georeference_status IN ('unlocated','candidate','verified')),
  verification_status text NOT NULL CHECK (verification_status IN ('historical_documented_unmatched','historical_documented_crs_unconfirmed','historical_documented_provisional_georeference','osm_mapped_attribute_not_field_verified','verified_current','unverified_osm_map_feedback_not_maintenance_observation','synthetic_test_only')),
  observation_date date,
  observed_period_start date,
  observed_period_end date,
  source_date_raw text,
  date_precision text NOT NULL CHECK (date_precision IN ('day','month','interval','unknown')),
  report_year integer,
  publication_year integer,
  gps_accuracy_m numeric CHECK (gps_accuracy_m IS NULL OR gps_accuracy_m >= 0),
  photo_reference text,
  reviewer text,
  reviewed_at timestamptz,
  raw_payload jsonb NOT NULL,
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK (georeference_status <> 'unlocated' OR latitude IS NULL),
  CHECK (georeference_status = 'unlocated' OR latitude IS NOT NULL),
  CHECK ((chainage_start_m IS NULL) = (chainage_end_m IS NULL)),
  CHECK (chainage_end_m IS NULL OR chainage_end_m > chainage_start_m),
  CHECK ((observed_period_start IS NULL) = (observed_period_end IS NULL)),
  CHECK (observed_period_end IS NULL OR observed_period_end >= observed_period_start),
  CHECK (verification_status <> 'verified_current' OR (georeference_status='verified' AND observation_date IS NOT NULL AND reviewer IS NOT NULL AND reviewed_at IS NOT NULL AND asset_id IS NOT NULL))
);
CREATE INDEX observation_geom_gix ON geofix.observation USING gist(geom);

CREATE TABLE geofix.survey_coverage (
  survey_id text PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  asset_id text NOT NULL REFERENCES geofix.asset(asset_id),
  observed_start timestamptz NOT NULL,
  observed_end timestamptz NOT NULL CHECK (observed_end >= observed_start),
  team text NOT NULL,
  complete boolean NOT NULL,
  issue_count integer CHECK (issue_count IS NULL OR issue_count >= 0),
  limitations text,
  raw_payload jsonb NOT NULL
);

CREATE TABLE geofix.network_vertex (
  network_version text NOT NULL,
  vertex_id bigint NOT NULL,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  geom geometry(Point,4326) NOT NULL,
  PRIMARY KEY (network_version,vertex_id)
);
CREATE INDEX network_vertex_geom_gix ON geofix.network_vertex USING gist(geom);

CREATE TABLE geofix.network_edge (
  network_version text NOT NULL,
  edge_id bigint NOT NULL,
  asset_id text NOT NULL REFERENCES geofix.asset(asset_id),
  source_vertex bigint NOT NULL,
  target_vertex bigint NOT NULL,
  mode text NOT NULL CHECK (mode IN ('pedestrian','vehicle')),
  cost_m double precision NOT NULL CHECK (cost_m = -1 OR cost_m > 0),
  reverse_cost_m double precision NOT NULL CHECK (reverse_cost_m = -1 OR reverse_cost_m > 0),
  geom geometry(LineString,4326) NOT NULL,
  access_evidence jsonb NOT NULL,
  PRIMARY KEY(network_version,edge_id),
  FOREIGN KEY(network_version,source_vertex) REFERENCES geofix.network_vertex(network_version,vertex_id),
  FOREIGN KEY(network_version,target_vertex) REFERENCES geofix.network_vertex(network_version,vertex_id),
  CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom))
);
CREATE INDEX network_edge_geom_gix ON geofix.network_edge USING gist(geom);

CREATE TABLE geofix.knowledge_chunk (
  chunk_id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES geofix.source_document(source_id),
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  corpus_version text NOT NULL,
  source_locator text NOT NULL,
  content_hash text NOT NULL,
  text_content text NOT NULL,
  evidence_class text NOT NULL,
  embedding_model text NOT NULL,
  embedding_revision text NOT NULL,
  embedding_dimensions integer NOT NULL CHECK (embedding_dimensions > 0),
  embedding vector,
  CHECK (embedding IS NULL OR vector_dims(embedding)=embedding_dimensions)
);
-- Vector index intentionally deferred until one fixed dimension/model/operator is chosen.

CREATE TABLE geofix.analysis_run (
  analysis_run_id uuid PRIMARY KEY,
  dataset_id text NOT NULL REFERENCES geofix.dataset(dataset_id),
  aoi_id text REFERENCES geofix.study_area(aoi_id),
  operation text NOT NULL,
  version_context jsonb NOT NULL,
  validated_parameters jsonb NOT NULL,
  state text NOT NULL CHECK (state IN ('completed','insufficient_evidence','no_path','failed')),
  result_json jsonb NOT NULL,
  computed_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > computed_at)
);

CREATE TABLE geofix.answer_cache (
  cache_key text PRIMARY KEY CHECK (cache_key ~ '^[a-f0-9]{64}$'),
  analysis_run_id uuid NOT NULL REFERENCES geofix.analysis_run(analysis_run_id),
  canonical_context jsonb NOT NULL,
  access_scope text NOT NULL,
  result_json jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (expires_at > created_at)
);
CREATE INDEX answer_cache_expiry_idx ON geofix.answer_cache(expires_at);
