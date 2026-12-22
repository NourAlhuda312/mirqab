-- Append-only administrative decisions; original submissions remain unchanged.
CREATE TABLE geofix.report_review (
 decision_id uuid PRIMARY KEY,
 observation_id text NOT NULL UNIQUE REFERENCES geofix.pending_observation,
 decision text NOT NULL CHECK(decision IN ('approved','rejected')),
 reviewer_name text NOT NULL CHECK(btrim(reviewer_name)<>''),
 decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reason text NOT NULL CHECK(btrim(reason)<>''),
 location_checked boolean NOT NULL,
 evidence_checked boolean NOT NULL,
 duplicate_checked boolean NOT NULL,
 evidence_summary text NOT NULL,
 duplicate_of text REFERENCES geofix.pending_observation(observation_id),
 latitude double precision CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision CHECK(longitude BETWEEN -180 AND 180),
 condition double precision CHECK(condition BETWEEN 0 AND 1),
 exposure double precision CHECK(exposure BETWEEN 0 AND 1),
 accessibility double precision CHECK(accessibility BETWEEN 0 AND 1),
 request_payload jsonb NOT NULL,
 CHECK(duplicate_of IS NULL OR duplicate_of<>observation_id),
 CHECK((latitude IS NULL)=(longitude IS NULL)),
 CHECK(decision<>'approved' OR (location_checked AND evidence_checked AND duplicate_checked
   AND btrim(evidence_summary)<>'' AND duplicate_of IS NULL AND latitude IS NOT NULL
   AND condition IS NOT NULL AND exposure IS NOT NULL AND accessibility IS NOT NULL))
);
GRANT SELECT,INSERT ON geofix.report_review TO mirqab_app;
GRANT SELECT(submitted_at) ON geofix.pending_observation TO mirqab_app;
-- No UPDATE or DELETE grant: final decisions are immutable to the runtime role.
