"""Explicit application composition. Never migrates, imports or approves data."""
import asyncio
import os
from dataclasses import dataclass, field

import psycopg
from psycopg.rows import dict_row
from fastapi.responses import JSONResponse

from backend.app.adapter import Services
from backend.app.errors import ERROR_POLICY, ServiceFailure
from backend.app.main import create_app
from shared.domain import DomainError
from shared.validation import OPERATIONS

ALL_OPERATIONS = frozenset(operation['id'] for operation in OPERATIONS)
REQUIRED_TABLES = ('dataset', 'source_document', 'staging_record', 'asset',
                   'report_review','observation', 'study_area', 'pending_observation','dataset_source',
                   'historical_assessment','document_passage','network_review',
                   'screening','network_edge','network_vertex','answer_cache','analysis_run')


@dataclass(frozen=True)
class RuntimeSettings:
    dsn: str = field(default='', repr=False)
    access_scope: str = 'local-development'
    enabled_operations: frozenset[str] = ALL_OPERATIONS

    def __post_init__(self):
        if not self.access_scope.strip() or not self.enabled_operations <= ALL_OPERATIONS:
            raise ValueError('Invalid runtime access scope or enabled operations')

    @classmethod
    def from_environment(cls):
        enabled = os.getenv('MIRQAB_ENABLED_OPERATIONS')
        operations = ALL_OPERATIONS if enabled is None else frozenset(
            name.strip() for name in enabled.split(',') if name.strip())
        return cls(os.getenv('MIRQAB_DSN', '').strip(),
                   os.getenv('MIRQAB_ACCESS_SCOPE', 'local-development'), operations)


class DomainServiceBridge:
    """Translate only the concrete domain error; preserve canonical envelopes."""
    def __init__(self, implementation, enabled_operations=ALL_OPERATIONS):
        self.implementation = implementation
        self.enabled_operations = frozenset(enabled_operations)
        if not self.enabled_operations <= ALL_OPERATIONS:
            raise ValueError('Unknown runtime operation')

    async def execute(self, operation, arguments):
        if operation not in self.enabled_operations:
            raise NotImplementedError
        try:
            return await self.implementation.execute(operation, arguments)
        except DomainError as exc:
            code = exc.code if isinstance(exc.code, str) and exc.code in ERROR_POLICY else 'PROVIDER_UNAVAILABLE'
            raise ServiceFailure(code) from None


def database_readiness(settings):
    """Connectivity/schema checks, not GIS review or model acceptance."""
    if not settings.dsn:
        return {'status': 'not_configured', 'database_connected': False}, 503
    try:
        with psycopg.connect(settings.dsn, connect_timeout=3, row_factory=dict_row) as c:
            c.execute("SET LOCAL statement_timeout = '3s'")
            required=REQUIRED_TABLES+(('knowledge_chunk',) if os.getenv('MIRQAB_RAG_MODE')=='vector' else ())
            tables = c.execute('select name,to_regclass(name)::text present from unnest(%s::text[]) name',
                               (['geofix.'+name for name in required],)).fetchall()
            missing = [row['name'] for row in tables if row['present'] is None]
            extensions = [row['extname'] for row in c.execute(
                "select extname from pg_extension where extname in ('postgis','pgrouting','vector') order by extname").fetchall()]
            required_extensions={'postgis','pgrouting'}|({'vector'} if os.getenv('MIRQAB_RAG_MODE')=='vector' else set())
            missing_extensions=sorted(required_extensions-set(extensions))
            result = {'status': 'schema_not_ready' if missing else 'database_ready',
                      'database_connected': True, 'missing_tables': missing,
                      'extensions': extensions,'missing_extensions':missing_extensions}
            if missing or missing_extensions:
                result['status']='schema_not_ready'
                return result, 503
            counts = c.execute("""select
                (select count(*) from geofix.dataset) datasets,
                (select count(*) from geofix.dataset where accepted_by is not null and accepted_at is not null) accepted_datasets,
                (select count(*) from geofix.study_area where state='reviewed') reviewed_areas,
                (select count(*) from geofix.asset where geometry_state='verified') reviewed_geometries""").fetchone()
            result['data'] = counts
            result['enabled_operations'] = sorted(settings.enabled_operations)
            # Presence is reported explicitly; it does not verify a live model call.
            result['configuration'] = {
                'groq_credentials_present': bool(os.getenv('GROQ_API_KEY') and os.getenv('GROQ_MODEL')),
                'embedding_settings_present': all(os.getenv('EMBEDDING_'+key) for key in ('MODEL','REVISION','DIMENSIONS')),
            }
            return result, 200
    except psycopg.Error:
        return {'status': 'database_unavailable', 'database_connected': False}, 503


def create_runtime_app(settings=None):
    settings = settings or RuntimeSettings.from_environment()
    bridge = DomainServiceBridge(Services(settings.dsn, settings.access_scope), settings.enabled_operations) if settings.dsn else None
    if bridge and os.getenv('MIRQAB_RAG_MODE')=='vector':
        from rag.evidence import vector
        vector('local model startup warmup')
    application = create_app(services=bridge)
    application.title = 'Mirqab'

    @application.get('/readyz', include_in_schema=False)
    async def readyz():
        try:
            async with asyncio.timeout(5):
                result, status = await asyncio.to_thread(database_readiness, settings)
        except Exception:
            result, status = {'status': 'database_unavailable', 'database_connected': False}, 503
        return JSONResponse(result, status_code=status)

    return application
