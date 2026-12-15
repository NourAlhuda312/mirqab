import hashlib
import json
from uuid import uuid4

from psycopg.types.json import Jsonb


def key(context):
    return hashlib.sha256(
        json.dumps(
            context, sort_keys=True, separators=(",", ":"), allow_nan=False
        ).encode()
    ).hexdigest()


def lookup(c, context):
    row = c.execute(
        """select result_json from geofix.answer_cache where cache_key=%s
      and access_scope=%s and expires_at>clock_timestamp()""",
        (key(context), context["access"]),
    ).fetchone()
    if row:
        result = row["result_json"]
        result["request_id"] = str(uuid4())
        result["provenance"]["cache_hit"] = True
        return result


def store(c, context, result):
    if result.get("status") != "completed" or not result.get("citations"):
        return
    run = uuid4()
    c.execute(
        """insert into geofix.analysis_run values (%s,%s,%s,'query_chat',%s,%s,'completed',%s,now(),now()+interval '15 minutes')""",
        (
            run,
            context["dataset"],
            context["arguments"]["aoi_id"],
            Jsonb(context),
            Jsonb(context["arguments"]),
            Jsonb(result),
        ),
    )
    c.execute(
        """insert into geofix.answer_cache values (%s,%s,%s,%s,%s,now(),now()+interval '15 minutes')
      on conflict(cache_key) do update set analysis_run_id=excluded.analysis_run_id,result_json=excluded.result_json,
      created_at=excluded.created_at,expires_at=excluded.expires_at""",
        (key(context), run, Jsonb(context), context["access"], Jsonb(result)),
    )
