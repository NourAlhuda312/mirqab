"""Single source of contract loading/validation; no feature processing."""
import json
from pathlib import Path
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[1]
API_VERSION = "0.1.0"
DEFINITIONS = json.loads((ROOT / "backend/app/schema/definitions.json").read_text(encoding="utf-8"))["$defs"]
OPERATIONS = json.loads((ROOT / "backend/app/schema/operations.json").read_text(encoding="utf-8"))

def schema(name):
    return {"$schema": "https://json-schema.org/draft/2020-12/schema", "$ref": "#/$defs/" + name, "$defs": DEFINITIONS}

def validate(name, value):
    Draft202012Validator(schema(name), format_checker=FormatChecker()).validate(value)
