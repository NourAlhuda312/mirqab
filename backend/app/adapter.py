"""Opt-in service boundary. The HTTP application remains owned by the API team."""

import asyncio
import os
from datetime import UTC, datetime
from uuid import uuid4

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

from ai_engine import cache
from gis.services import spatial
from rag.evidence import config, retrieve
from routing.path import route
from shared.domain import DomainError, check, operations
from shared.validation import API_VERSION, validate
from backend.app.workspace import describe


# One association rule for catalogue display and submission. Pending submissions
# never register a source; an empty dataset therefore cannot bootstrap itself.
DATASET_SOURCES_SQL = """select source_id from geofix.dataset_source where dataset_id=d.dataset_id
      union select source_id from geofix.staging_record where dataset_id=d.dataset_id
      union select source_id from geofix.asset where dataset_id=d.dataset_id
      union select source_id from geofix.observation where dataset_id=d.dataset_id"""


def submit(c, a):
    raw = a.get('raw_payload', {})
    if raw.get('entry_mode') == 'public_report':
        test_only = raw.get('test_only') is True
        expected_status = 'synthetic_test_only' if test_only else 'unreviewed_field_observation'
        if a['dataset_id'] != 'field-notes' or a['verification_status'] != expected_status or a['source_id'] != 'FIELD-NOTES':
            raise DomainError('INVALID_ARGUMENT','Invalid public reporting channel')
        if raw.get('location_method') == 'text':
            location = [a.get('road_name_raw'), raw.get('nearby_landmark')]
            if (a['latitude'] is not None or a['longitude'] is not None
                    or not any(isinstance(v, str) and len(v.strip()) >= 3 for v in location)
                    or not isinstance(raw.get('description'), str) or not raw['description'].strip()):
                raise DomainError('INVALID_ARGUMENT','Describe the place and damage without a point')
        elif a['latitude'] is None or a['longitude'] is None or not c.execute("""select 1 from geofix.study_area where dataset_id='osm'
          and state='reviewed' and ST_Covers(geom,ST_SetSRID(ST_Point(%s,%s),4326))""",
          (a['longitude'],a['latitude'])).fetchone():
            raise DomainError('INVALID_ARGUMENT','Report is outside the project area')
    for lo, hi in (
        ("latitude", "longitude"),
        ("observed_period_start", "observed_period_end"),
        ("source_x", "source_y"),
    ):
        if (a[lo] is None) != (a[hi] is None):
            raise DomainError("INVALID_ARGUMENT", "Incomplete pair")
    if (
        (
            a["chainage_start_m"] is not None
            and a["chainage_end_m"] is not None
            and a["chainage_start_m"] > a["chainage_end_m"]
        )
        or (
            a["observed_period_start"]
            and a["observed_period_start"] > a["observed_period_end"]
        )
        or ((a["georeference_status"] == "unlocated") != (a["latitude"] is None))
    ):
        raise DomainError("INVALID_ARGUMENT", "Inconsistent observation")
    expected_version = a.get('dataset_version') or a.get('raw_payload',{}).get('selected_dataset_version')
    if expected_version is not None and not c.execute(
        'select 1 from geofix.dataset where dataset_id=%s and version=%s',
        (a['dataset_id'],expected_version),
    ).fetchone():
        raise DomainError('INVALID_ARGUMENT','Dataset version changed')
    if a.get('asset_id') and not c.execute('select 1 from geofix.asset where dataset_id=%s and asset_id=%s',
                                         (a['dataset_id'],a['asset_id'])).fetchone():
        raise DomainError('INVALID_ARGUMENT','Asset does not belong to dataset')
    existing = c.execute('select payload from geofix.pending_observation where observation_id=%s',
                         (a['observation_id'],)).fetchone()
    if existing:
        if existing['payload'] == a:
            return {'observation_id':a['observation_id'],'state':'pending_review'}
        raise DomainError('INVALID_ARGUMENT','Submission ID already has different content')
    try:
        inserted = c.execute(
            f"""insert into geofix.pending_observation(observation_id,dataset_id,source_id,payload)
            select %s,%s,%s,%s where exists (
              select 1 from geofix.dataset d where d.dataset_id=%s
              and %s in ({DATASET_SOURCES_SQL})
            ) on conflict(observation_id) do nothing""",
            (a["observation_id"], a["dataset_id"], a["source_id"], Jsonb(a),
             a["dataset_id"], a["source_id"]),
        ).rowcount
        if inserted != 1:
            existing = c.execute('select payload from geofix.pending_observation where observation_id=%s',
                                 (a['observation_id'],)).fetchone()
            if not existing or existing['payload'] != a:
                raise DomainError("INVALID_ARGUMENT", "Source is not registered for dataset or ID conflicts")
    except psycopg.IntegrityError:
        raise DomainError(
            "INVALID_ARGUMENT", "Invalid reference or duplicate submission"
        ) from None
    return {"observation_id": a["observation_id"], "state": "pending_review"}


def datasets(c):
    return c.execute(f"""select dataset_id,version,state,record_count,array(
      {DATASET_SOURCES_SQL} order by 1
      ) source_ids from geofix.dataset d order by dataset_id limit 200""").fetchall()


def scope(c, op, a):
    version = a.get("dataset_version") or os.getenv("MIRQAB_CORPUS_DATASET")
    d = c.execute(
        """select dataset_id,state from geofix.dataset where version=%s and accepted_at is not null and accepted_by is not null and state<>'not_acquired'""",
        (version,),
    ).fetchone()
    if not d:
        raise DomainError()
    if (
        (op == "find_nearby_issues" and d['state'] != 'simulation')
        or a.get("cohort") == "verified_current"
        or (op == "query_chat" and not a["include_historical"] and d['state'] != 'simulation')
    ) and d["state"] != "verified_current":
        raise DomainError()
    if a.get("cohort", "").startswith("historical") and d["state"] != "historical":
        raise DomainError()
    if a.get('cohort') == 'synthetic_test_only' and d['state'] != 'simulation':
        raise DomainError()
    area = None
    if "aoi_id" in a:
        b = c.execute(
            "select version from geofix.study_area where aoi_id=%s and dataset_id=%s and state='reviewed'",
            (a["aoi_id"], d["dataset_id"]),
        ).fetchone()
        if not b:
            raise DomainError()
        area = b["version"]
    corpus = a.get("corpus_version")
    embedding = None
    network = a.get("network_version")
    if op == "query_chat":
        network = os.getenv("MIRQAB_NETWORK")
        if a["include_historical"] and version == os.getenv('MIRQAB_CORPUS_DATASET'):
            corpus = os.getenv("MIRQAB_CORPUS")
    if op == "retrieve_evidence" or corpus:
        if (
            not corpus
            or corpus != os.getenv("MIRQAB_CORPUS")
            or version != os.getenv("MIRQAB_CORPUS_DATASET")
        ):
            raise DomainError()
        embedding = 'postgres-fulltext-v1' if os.getenv('MIRQAB_RAG_MODE') == 'lexical' else "/".join(map(str, config()))
    return d["dataset_id"], {
        "dataset_version": version,
        "aoi_version": area,
        "network_version": network,
        "corpus_version": corpus,
        "embedding_version": embedding,
        "method_version": a.get("method_version", "mirqab-v1"),
    }


class Services:
    def __init__(self, dsn, access="local"):
        self.dsn = dsn
        self.access = access

    async def execute(self, operation, arguments):
        check(operation, arguments)
        try:
            return await asyncio.to_thread(self.run, operation, arguments)
        except (TimeoutError, psycopg.errors.QueryCanceled):
            raise DomainError("TIMEOUT", "Service timeout") from None
        except (psycopg.Error, ImportError, KeyError, OSError):
            raise DomainError() from None

    def run(self, op, a):
        with psycopg.connect(self.dsn, row_factory=dict_row, connect_timeout=4) as c:
            c.execute("SET LOCAL statement_timeout = '8s'")
            result = self.dispatch(c, op, a)
            validate(operations[op]["output"], result)
            return result

    def dispatch(self, c, op, a):
        req = {"request_id": str(uuid4())}
        if op == "list_datasets":
            return dict(**req, datasets=datasets(c))
        if op == "create_observation":
            return dict(**req, **submit(c, a))
        if op in {'list_report_reviews','get_report_review','decide_report_review'}:
            from backend.app.reviews import execute
            return execute(c,op,a)
        if op=='plan_maintenance_tour':
            from routing.tour import plan
            return plan(c,a)
        if op == 'describe_workspace':
            return dict(**req, **describe(c,a))
        dataset, versions = scope(c, op, a)
        citations, warnings = [], []
        if op == "compute_route":
            status, data = route(c, a, dataset)
            ids = [f["properties"]["asset_id"] for f in data["features"]["features"]]
            citations = c.execute(
                """select s.source_id,s.title source_title,s.source_url,x.asset_id locator,
            'osm_mapped_attribute_not_field_verified' evidence_class,s.publication_year,
            s.date_metadata->>'observation_period_raw' observation_period_raw
            from geofix.asset x join geofix.source_document s using(source_id) where asset_id=any(%s) order by asset_id""",
                (ids,),
            ).fetchall()
        elif op == "retrieve_evidence":
            status, data, citations, warnings = retrieve(c, a, dataset)
        elif op == "query_chat":
            from ai_engine.chat import generate

            context = dict(
                **versions,
                dataset=dataset,
                arguments=a,
                access=self.access,
                model=os.getenv("GROQ_MODEL") if os.getenv('MIRQAB_CHAT_MODE') != 'local_tools' else 'local-tools-no-llm',
                prompt="map-context-v3-grounded",
                schema=API_VERSION,
                threshold=os.getenv("MIRQAB_MIN_SIMILARITY"),
            )
            hit = cache.lookup(c, context) if not a.get("map_context") else None
            if hit:
                return hit
            if a.get('map_context') is not None:
                from ai_engine.map_chat import respond
                versions['method_version']='map-weighted-v1'
                status, data, citations, warnings = respond(c,a,dataset)
            else:
                status, data, citations, warnings = asyncio.run(generate(a, versions, self.dsn))
        else:
            status, data, citations, warnings = spatial(c, op, a, dataset)
        result = dict(
            **req,
            status=status,
            data=data,
            citations=citations,
            warnings=warnings,
            provenance=dict(
                **versions,
                computed_at=datetime.now(UTC).isoformat(),
                cache_hit=False,
            ),
        )
        state=c.execute('select state from geofix.dataset where dataset_id=%s',(dataset,)).fetchone()
        if state['state']=='simulation' and (op!='query_chat' or a.get('map_context') is None or any(row['evidence_class']=='synthetic_test_only' for row in citations)):
            warning='SIMULATION: generated conditions and access assumptions; no field survey or verified real route.'
            if op=='query_chat' and a.get('map_context') is not None and a['language']=='ar':
                warning='بيانات محاكاة: الحالة وافتراضات الوصول مولّدة، دون مسح ميداني أو مسار واقعي متحقق منه.'
            result['warnings'].insert(0,warning)
        result["warnings"] = list(dict.fromkeys(result["warnings"]))
        if op == "query_chat" and a.get("map_context") is None:
            cache.store(c, context, result)
        return result
