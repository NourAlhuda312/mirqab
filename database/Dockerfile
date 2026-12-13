# Development image: one PostgreSQL instance with all approved extensions.
# OS package versions/base image digest must be locked before a deployment release.
FROM postgres:16-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends \
    postgresql-16-postgis-3 postgresql-16-postgis-3-scripts \
    postgresql-16-pgrouting postgresql-16-pgvector \
    && rm -rf /var/lib/apt/lists/*
