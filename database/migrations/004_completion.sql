-- Application completion. Explicit owner migration; no automatic data promotion.
ALTER TABLE geofix.dataset DROP CONSTRAINT dataset_state_check;
ALTER TABLE geofix.dataset ADD CHECK(state IN
 ('not_acquired','provisional','historical','verified_current','simulation'));
ALTER TABLE geofix.screening DROP CONSTRAINT screening_cohort_check;
ALTER TABLE geofix.screening ADD CHECK(cohort IN
 ('verified_current','historical_2018_network','historical_2024_sections','synthetic_test_only'));
ALTER TABLE geofix.observation DROP CONSTRAINT observation_verification_status_check;
ALTER TABLE geofix.observation ADD CHECK(verification_status IN
 ('historical_documented_unmatched','historical_documented_crs_unconfirmed',
  'historical_documented_provisional_georeference','osm_mapped_attribute_not_field_verified',
  'verified_current','unverified_osm_map_feedback_not_maintenance_observation',
  'synthetic_test_only','unreviewed_field_observation'));
-- Observation chainage can be a point, a section or independently unknown.
-- The historical_assessment section constraints remain unchanged.
DO $$ DECLARE item record; BEGIN
 FOR item IN SELECT conname FROM pg_constraint
 WHERE conrelid='geofix.observation'::regclass AND contype='c'
 AND (pg_get_constraintdef(oid) LIKE '%chainage_start_m IS NULL%'
      OR pg_get_constraintdef(oid) LIKE '%chainage_end_m > chainage_start_m%')
 LOOP EXECUTE format('ALTER TABLE geofix.observation DROP CONSTRAINT %I',item.conname); END LOOP;
END $$;
ALTER TABLE geofix.observation ADD CHECK(chainage_end_m IS NULL OR chainage_end_m>=0);
ALTER TABLE geofix.observation ADD CHECK(chainage_start_m IS NULL OR chainage_end_m IS NULL OR chainage_end_m>=chainage_start_m);
GRANT SELECT(observation_id,dataset_id,source_id,payload) ON geofix.pending_observation TO mirqab_app;

CREATE TABLE geofix.dataset_source (
 dataset_id text NOT NULL REFERENCES geofix.dataset,
 source_id text NOT NULL REFERENCES geofix.source_document,
 registration_note text NOT NULL,
 PRIMARY KEY(dataset_id,source_id)
);
GRANT SELECT ON geofix.dataset_source TO mirqab_app;
GRANT SELECT ON geofix.historical_assessment TO mirqab_app;

CREATE FUNCTION geofix.keep_snapshot_identity() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.dataset_id IS DISTINCT FROM OLD.dataset_id OR NEW.version IS DISTINCT FROM OLD.version THEN
   RAISE EXCEPTION 'Dataset snapshot identity is immutable; create another dataset';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER immutable_dataset_snapshot BEFORE UPDATE ON geofix.dataset
FOR EACH ROW EXECUTE FUNCTION geofix.keep_snapshot_identity();

-- Full-text fallback is explicit; vector retrieval remains available via 003.
CREATE TABLE geofix.document_passage (
 passage_id text PRIMARY KEY,
 dataset_id text NOT NULL REFERENCES geofix.dataset,
 source_id text NOT NULL REFERENCES geofix.source_document,
 locator text NOT NULL,
 evidence_class text NOT NULL,
 text_content text NOT NULL,
 content_hash text NOT NULL,
 corpus_version text NOT NULL,
 tokens tsvector GENERATED ALWAYS AS (to_tsvector('simple',text_content)) STORED
);
CREATE INDEX document_passage_tokens ON geofix.document_passage USING gin(tokens);
GRANT SELECT ON geofix.document_passage TO mirqab_app;
