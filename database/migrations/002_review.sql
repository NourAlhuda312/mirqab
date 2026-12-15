CREATE UNIQUE INDEX dataset_version ON geofix.dataset(version);
CREATE UNIQUE INDEX staged_order ON geofix.staging_record(dataset_id,source_id,source_row_order);
CREATE INDEX observation_distance ON geofix.observation USING gist((geom::geography));
CREATE INDEX asset_dataset ON geofix.asset(dataset_id);
CREATE TABLE geofix.pending_observation(
 observation_id text PRIMARY KEY CHECK (btrim(observation_id)<>''),
 dataset_id text NOT NULL REFERENCES geofix.dataset,
 source_id text NOT NULL REFERENCES geofix.source_document,
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),
 submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE geofix.network_review(
 network_version text PRIMARY KEY,
 dataset_id text NOT NULL REFERENCES geofix.dataset,
 reviewer text NOT NULL CHECK(btrim(reviewer)<>''),
 reviewed_at timestamptz NOT NULL,
 UNIQUE(network_version,dataset_id)
);
ALTER TABLE geofix.network_vertex ADD FOREIGN KEY(network_version,dataset_id)
 REFERENCES geofix.network_review(network_version,dataset_id);
ALTER TABLE geofix.network_edge ADD CHECK(edge_id>0 AND cost_m<'Infinity' AND reverse_cost_m<'Infinity');
CREATE TABLE geofix.screening(
 dataset_id text REFERENCES geofix.dataset,
 asset_id text REFERENCES geofix.asset,
 evidence_id text NOT NULL,
 source_id text NOT NULL REFERENCES geofix.source_document,
 locator text NOT NULL,
 cohort text NOT NULL CHECK(cohort IN ('verified_current','historical_2018_network','historical_2024_sections')),
 condition numeric CHECK(condition BETWEEN 0 AND 1),
 exposure numeric CHECK(exposure BETWEEN 0 AND 1),
 accessibility numeric CHECK(accessibility BETWEEN 0 AND 1),
 reviewer text NOT NULL CHECK(btrim(reviewer)<>''),
 PRIMARY KEY(dataset_id,cohort,asset_id)
);
CREATE ROLE mirqab_app NOLOGIN;
GRANT USAGE ON SCHEMA geofix TO mirqab_app;
GRANT SELECT ON geofix.dataset,geofix.study_area,geofix.asset,geofix.observation,
 geofix.network_edge,geofix.network_vertex,geofix.network_review,geofix.screening,
 geofix.source_document,geofix.answer_cache TO mirqab_app;
GRANT SELECT(dataset_id,source_id) ON geofix.staging_record TO mirqab_app;
GRANT INSERT ON geofix.pending_observation,geofix.analysis_run,geofix.answer_cache TO mirqab_app;
GRANT UPDATE ON geofix.answer_cache TO mirqab_app;
