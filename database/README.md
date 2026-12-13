# Database design, not a deployed application schema

init/001_extensions.sql is the only automatic initialization. design/001_schema.sql contains 14 proposed tables corresponding to the ERD. It is deliberately excluded from init mounts. Review it jointly, add a versioned migration and test a disposable database before applying it. SQL syntax validation does not establish extension runtime compatibility, constraint semantics or adequate application privileges.

The model preserves immutable source records, raw payloads and locators; distinct historical/current evidence; route origins/directions; survey coverage; versioned routing vertices/edges; cited vector chunks; analysis runs and repeated-answer cache. The ERD shows primary/foreign keys and key fields rather than every column. The SQL is the full design candidate.

The database recipe installs PostGIS, pgvector and pgRouting for PostgreSQL 16 through the image's PostgreSQL apt repository. Build/image/extension availability must be verified in Docker; package versions and image digests remain unlocked. Do not present unrun container checks as passed. Record `SELECT postgis_full_version()`, `SELECT pgr_version()` and `SELECT extname, extversion FROM pg_extension` when runtime verification is possible.

Source package schema.sql is not used as the application schema because its historical/survey field preservation and evidence constraints are incomplete. No imported rows or normalized datasets are bundled. Future migrations need minimal-privilege application roles; the local development bootstrap role is not a public deployment permission model.
