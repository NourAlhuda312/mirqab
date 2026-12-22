"""Generate OpenAPI and MCP declarations from shared schemas. No feature code."""
import json
from pathlib import Path
from shared.validation import DEFINITIONS, OPERATIONS, schema
ROOT = Path(__file__).resolve().parents[1]

def convert(value):
    if isinstance(value, dict):
        return {k: (v.replace("#/$defs/", "#/components/schemas/") if k == "$ref" else convert(v)) for k, v in value.items()}
    if isinstance(value, list):
        return [convert(v) for v in value]
    return value

def build():
    paths = {"/healthz": {"get": {"operationId": "healthz", "summary": "Process liveness only; no database or feature readiness", "responses": {"200": {"description": "Scaffold process alive", "content": {"application/json": {"schema": {"$ref": "#/components/schemas/Health"}}}}}}}}
    for op in OPERATIONS:
        responses = {}
        for code, model, desc in [("200", op["output"], "Success when configured services and evidence are ready"), ("400", "Error", "Malformed JSON"), ("401", "Error", "Reviewer authentication required"), ("409", "Error", "A different final decision exists"), ("422", "Error", "Invalid arguments"), ("501", "Error", "Feature unimplemented"), ("503", "Error", "PLANNED dependency/data not ready")]:
            responses[code] = {"description": desc, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/" + model}}}}
        node = {"operationId": op["id"], "summary": "" + op["id"], "x-implementation-status": "requires-configured-services", "responses": responses}
        if op["id"] in {"list_report_reviews","get_report_review","decide_report_review"}:
            node["security"]=[{"reviewerBearer":[]}]
        if op["input"]:
            node["requestBody"] = {"required": True, "content": {"application/json": {"schema": {"$ref": "#/components/schemas/" + op["input"]}}}}
        paths[op["path"]] = {op["method"].lower(): node}
    api = {"openapi": "3.1.0", "info": {"title": "Mirqab API", "version": "0.1.0", "description": "Shared API; availability depends on runtime configuration and evidence readiness."}, "servers": [{"url": "http://localhost:8000"}], "paths": paths, "components": {"schemas": convert(DEFINITIONS),"securitySchemes":{"reviewerBearer":{"type":"http","scheme":"bearer"}}}}
    tools = []
    for op in OPERATIONS:
        if not op["mcp"]:
            continue
        tools.append({"name": op["mcp"], "description": "Read-only Mirqab tool: " + op["id"], "inputSchema": {"type": "object", **schema(op["input"])}, "outputSchema": {"type": "object", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"$ref": "#/$defs/" + op["output"]}, {"$ref": "#/$defs/Error"}], "$defs": DEFINITIONS}, "annotations": {"readOnlyHint": True, "destructiveHint": False, "openWorldHint": False}})
    return api, {"contract_version": "0.1.0", "transport": "stdio", "tools": tools}

if __name__ == "__main__":
    api, mcp = build()
    for name, value in [("openapi.json", api), ("tools.json", mcp)]:
        (ROOT / "backend/app/schema" / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
