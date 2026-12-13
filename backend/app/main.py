"""FastAPI shell: validates requests and explicitly reports missing features."""
import json
import os
from uuid import uuid4
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from jsonschema import ValidationError
from shared.validation import ROOT, API_VERSION, OPERATIONS, validate

app = FastAPI(title="Mirqab - scaffold", version=API_VERSION)
app.add_middleware(CORSMiddleware, allow_origins=[os.getenv("API_ORIGIN", "http://localhost:5173")], allow_methods=["GET", "POST"], allow_headers=["Content-Type"], allow_credentials=False)

def error(code, message, request_id, status):
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message, "request_id": request_id}})

@app.get("/healthz")
async def healthz():
    return {"status": "scaffold_alive", "features_implemented": False, "contract_version": API_VERSION}

def placeholder(operation):
    async def endpoint(request: Request):
        request_id = str(uuid4())
        if operation["input"]:
            try:
                payload = await request.json()
            except (json.JSONDecodeError, UnicodeDecodeError):
                return error("INVALID_ARGUMENT", "Request body must be valid JSON.", request_id, 400)
            try:
                validate(operation["input"], payload)
            except ValidationError as exc:
                field = ".".join(map(str, exc.absolute_path)) or "body"
                return error("INVALID_ARGUMENT", f"Invalid {field}; consult the API schema.", request_id, 422)
        return error("NOT_IMPLEMENTED", operation["id"] + " is a scaffold only.", request_id, 501)
    return endpoint

for operation in OPERATIONS:
    app.add_api_route(operation["path"], placeholder(operation), methods=[operation["method"]], name=operation["id"])

def canonical_openapi():
    return json.loads((ROOT / "backend/app/schema/openapi.json").read_text(encoding="utf-8"))

app.openapi = canonical_openapi
