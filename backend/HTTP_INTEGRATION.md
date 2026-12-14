# FastAPI service integration

The HTTP transport now resolves an explicitly supplied service through FastAPI `Depends(get_services)`, dispatches the existing operation ID and validated arguments to `MirqabServices.execute`, then validates the complete success envelope before returning it. It does not implement any domain operation.

## Entry points

- `backend.app.main.app`: unchanged Uvicorn import path. This application has **no configured service** and valid domain requests still return HTTP 501.
- `backend.app.main.create_app(services=None, *, service_timeout_seconds=30.0)`: builds an independent application, attaches the supplied instance to its own state and registers the existing routes. Creating or configuring one application does not change another application or the module-level default.
- `backend.app.dependencies.get_services(request)`: resolves only `request.app.state.mirqab_services`. It does not construct a service, import an implementation, connect to a database or load fixtures.
- `backend.app.errors.ServiceFailure`: an **HTTP-owned adapter exception**, not a new shared domain/MCP exception type. See the error policy below.

The supplied implementation must satisfy the existing, unchanged protocol in `backend/app/services.py`:

```python
async def execute(self, operation: str, arguments: dict) -> dict:
    ...
```

GET `list_datasets` receives `{}`; the seven POST operations receive their schema-validated JSON objects. Request fields are not renamed, augmented, defaulted or converted. The adapter does not calculate scores/routes, infer coordinates/dates, persist observations or assign evidence classes.

## Attaching the real implementation later

The caller supplies an already constructed instance:

```python
from backend.app.main import create_app
from backend.app.services import MirqabServices

def build_http_app(services: MirqabServices):
    return create_app(services=services, service_timeout_seconds=30.0)
```

This example intentionally accepts the instance rather than inventing a domain module, constructor or settings interface. Once the implementation exists, its composition entry point can construct it and expose the resulting application to Uvicorn. Alternatively, a lifespan/composition layer may attach a prepared instance to `application.state.mirqab_services`. The caller owns its initialization, per-process lifecycle, connection pooling and cleanup; HTTP does not call an assumed `close` method or initialize resources per request.

FastAPI dependency overrides are supported for isolated tests or an explicit provider composition:

```python
application = create_app()
application.dependency_overrides[get_services] = provider
```

Here `provider` must be a deliberately supplied callable returning or yielding the real service. There is no automatic module discovery or environment flag for turning a test provider on. A provider should resolve an available instance promptly; the execution deadline starts around `execute`, not around provider startup/cleanup.

## Validation and failure behavior

- Invalid JSON, including nonstandard NaN/Infinity constants, returns HTTP 400 `INVALID_ARGUMENT`. A schema-invalid request returns HTTP 422 before `execute` is called. Validation messages never echo input values or raw validator diagnostics.
- A service result must match the operation's existing output schema and be serializable as finite JSON. Malformed envelopes, unsupported objects and serialization failures return HTTP 503 `PROVIDER_UNAVAILABLE`. Responses are rejected, not repaired or filled with preview data.
- Successful envelopes are preserved, including the service's `request_id`, citations, warnings, provenance, unlocated IDs and `status`. Valid `no_path`/`insufficient_evidence` results stay HTTP 200. The observation schema accepts only a `pending_review` receipt; the transport never converts a different state into one.
- HTTP errors receive a newly generated UUID request reference. They use fixed public messages, not exception text. Unexpected failures log the operation ID and error reference without input/output payloads, exception messages or tracebacks. Client-supplied request-ID headers are not trusted to set the envelope reference.
- The domain route boundary also catches failures during dependency resolution so their safe responses pass through the existing CORS middleware. The configured allowed origin is unchanged.
- The default cooperative execution deadline is 30 seconds and can be supplied explicitly to `create_app`. This cancels an awaiting cooperative implementation; it does not kill synchronous/blocking code or prove a transaction was rolled back. There is no automatic retry or observation idempotency implementation. Coordinate server/client/provider deadlines and uncertain-write reconciliation when real services are attached.
- `/healthz` remains process liveness only, with `features_implemented: false`, even on an injected test app. Attaching one instance does not certify every feature or source as ready.

## HTTP-only failure policy

An integration adapter may translate an implementation's existing exceptions into `ServiceFailure(code)`. Domain modules do not need to import an HTTP exception; their shared error taxonomy and MCP handling remain a separate coordinated integration concern. Arbitrary exception attributes are not treated as trusted public error codes.

| Failure code | HTTP status |
|---|---|
| `NOT_IMPLEMENTED` | 501 |
| `INVALID_ARGUMENT` | 422 |
| `NOT_FOUND` | 422 |
| `DATA_NOT_READY` | 503 |
| `PROVIDER_UNAVAILABLE` | 503 |
| `TIMEOUT` | 503 |
| `INSUFFICIENT_EVIDENCE` raised as a failure | 503 |

This mapping deliberately uses only status codes already declared for these operations. `NOT_FOUND` describes an unresolved domain record/selection; it does not add a new HTTP 404 response to the shared declaration. Normal domain evidence shortages can instead be represented by the existing HTTP 200 `insufficient_evidence` success envelope. `NotImplementedError` maps to 501, `TimeoutError` to 503 `TIMEOUT`, and unexpected exceptions to 503 `PROVIDER_UNAVAILABLE`.

No canonical definitions, operation declarations, generated OpenAPI/MCP schemas, dependencies, database files, domain modules or MCP implementation were changed. The stored OpenAPI is still returned as the unchanged canonical JSON content, including its design-baseline descriptions; this increment does not claim that real domain services are implemented.

## Verification

From the repository root:

```powershell
.\.venv312\Scripts\python -m pytest
.\.venv312\Scripts\python -m scripts.check_project
```

For only the new transport checks:

```powershell
.\.venv312\Scripts\python -m pytest tests/test_http_integration.py
```

On 14 December 2026, **78 Python tests** passed (52 new HTTP integration checks plus the unchanged 26-test baseline), the project integrity check passed, and frontend schema synchronization, **129 frontend tests** and the production build passed. The previously noted Starlette/AnyIO deprecation and frontend bundle-size advisories remain; no dependency configuration was changed.

Checks include all eight operation dispatch/output pairs, invalid input before execution, strict JSON, failed output serialization, fixed public errors, dependency lifecycle/override isolation, CORS on provider failures, cooperative timeout, unchanged health/OpenAPI and lossless source transport. Synthetic providers and success envelopes are defined only in the new test file.

A local smoke check also ran two separate Uvicorn processes: the default app returned HTTP 501 for all eight operations; an explicitly injected test app returned eight schema-valid synthetic HTTP 200 responses. The default remained unavailable after test-app calls. Both returned the unchanged canonical OpenAPI. These results verify transport plumbing, not storage, GIS analysis, routing, RAG/Groq execution or current field evidence.

References: [FastAPI dependencies](https://fastapi.tiangolo.com/tutorial/dependencies/) and [dependency overrides](https://fastapi.tiangolo.com/advanced/testing-dependencies/).
