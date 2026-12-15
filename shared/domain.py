import json

from jsonschema import ValidationError

from shared.validation import OPERATIONS, validate

operations = {o["id"]: o for o in OPERATIONS}
tools = {o["mcp"] for o in OPERATIONS if o["mcp"]}


class DomainError(Exception):
    def __init__(self, code="DATA_NOT_READY", message="Reviewed data unavailable"):
        self.code = code
        super().__init__(message)


def check(name, args):
    if name not in operations:
        raise DomainError("NOT_FOUND", "Unknown operation")
    try:
        json.dumps(args, allow_nan=False)
        spec = operations[name]["input"]
        if spec:
            validate(spec, args)
        elif args != {}:
            raise ValueError()
    except (ValidationError, ValueError, TypeError):
        raise DomainError("INVALID_ARGUMENT", "Invalid arguments") from None


def collection(rows=()):
    return {"type": "FeatureCollection", "features": list(rows)}


def feature(key, geometry, **properties):
    return {
        "type": "Feature",
        "id": str(key),
        "geometry": geometry,
        "properties": properties,
    }


def citation(row):
    return {
        k: row[k]
        for k in (
            "source_id",
            "source_title",
            "source_url",
            "locator",
            "publication_year",
            "observation_period_raw",
            "evidence_class",
        )
    }


source_fields = """s.source_id,s.title source_title,s.source_url,s.publication_year,
s.date_metadata->>'observation_period_raw' observation_period_raw"""
