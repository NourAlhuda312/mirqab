"""Validated HTTP transport; domain execution is supplied explicitly through DI."""
import asyncio
import json
import logging
import math
import os
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from jsonschema import ValidationError

from backend.app.review_identity import REVIEW_OPERATIONS, authenticate, reviewer_identity
from backend.app.dependencies import get_services
from backend.app.errors import ERROR_POLICY, ServiceFailure
from backend.app.services import MirqabServices
from shared.validation import ROOT, API_VERSION, OPERATIONS, validate

logger = logging.getLogger(__name__)
Services = Annotated[MirqabServices | None, Depends(get_services)]


def error(code: str, message: str, request_id: str, status: int) -> JSONResponse:
    return JSONResponse(status_code=status, content={
        'error': {'code': code, 'message': message, 'request_id': request_id},
    })


def failure_response(exc: Exception, request_id: str, operation: str = 'dependency') -> JSONResponse:
    if isinstance(exc, ServiceFailure):
        code = exc.code
    elif isinstance(exc, NotImplementedError):
        code = 'NOT_IMPLEMENTED'
    elif isinstance(exc, TimeoutError):
        code = 'TIMEOUT'
    else:
        code = 'PROVIDER_UNAVAILABLE'
        # Do not log argument/response payloads, exception messages or tracebacks.
        logger.error('HTTP service failure operation=%s request_id=%s', operation, request_id)
    status, message = ERROR_POLICY[code]
    return error(code, message, request_id, status)


def reject_non_json_number(_value: str):
    raise ValueError('Non-finite JSON number')


class ServiceRoute(APIRoute):
    """Keep dependency-resolution failures inside the HTTP/CORS boundary too."""

    def get_route_handler(self):
        dispatch = super().get_route_handler()

        async def guarded(request: Request):
            try:
                return await dispatch(request)
            except Exception as exc:
                return failure_response(exc, str(uuid4()), self.name)
        return guarded


def operation_endpoint(operation):
    async def endpoint(request: Request, services: Services):
        request_id = str(uuid4())
        arguments = {}
        if operation['input']:
            try:
                arguments = json.loads(await request.body(), parse_constant=reject_non_json_number)
            except (ValueError, UnicodeDecodeError, RecursionError):
                return error('INVALID_ARGUMENT', 'Request body must be valid JSON.', request_id, 400)
            try:
                validate(operation['input'], arguments)
            except ValidationError:
                return error('INVALID_ARGUMENT', 'Arguments do not match the API schema.', request_id, 422)
        identity_token=None
        try:
            if services is None:
                raise NotImplementedError
            if operation['id'] in REVIEW_OPERATIONS:
                identity_token=reviewer_identity.set(authenticate(request.headers.get('authorization','')))
            # Cancellation is cooperative. It is not a guarantee of transaction rollback.
            async with asyncio.timeout(request.app.state.service_timeout_seconds):
                result = await services.execute(operation['id'], arguments)
            validate(operation['output'], result)
            # JSONResponse also rejects non-finite numbers / unsupported JSON values.
            # Preserve the service's complete validated envelope, including request_id.
            return JSONResponse(content=result)
        except Exception as exc:
            return failure_response(exc, request_id, operation['id'])
        finally:
            if identity_token is not None:reviewer_identity.reset(identity_token)
    return endpoint


def canonical_openapi():
    return json.loads((ROOT / 'backend/app/schema/openapi.json').read_text(encoding='utf-8'))


def create_app(services: MirqabServices | None = None, *, service_timeout_seconds: float = 30.0) -> FastAPI:
    """Compose an HTTP app without constructing or implementing domain services.

    The caller owns the supplied instance and its lifecycle. The default has no
    service and remains explicitly unavailable. No environment flag loads test data.
    """
    if isinstance(service_timeout_seconds, bool) or not isinstance(service_timeout_seconds, (int, float)) or not math.isfinite(service_timeout_seconds) or service_timeout_seconds <= 0:
        raise ValueError('service_timeout_seconds must be a positive finite number')
    application = FastAPI(title='Mirqab - scaffold', version=API_VERSION)
    application.state.mirqab_services = services
    application.state.service_timeout_seconds = service_timeout_seconds
    application.add_middleware(CORSMiddleware, allow_origins=[os.getenv('API_ORIGIN', 'http://localhost:5173')], allow_methods=['GET', 'POST'], allow_headers=['Content-Type','Authorization'], allow_credentials=False)

    @application.get('/healthz')
    async def healthz():
        # Attaching an instance does not certify all domain features or data as ready.
        return {'status': 'scaffold_alive', 'features_implemented': False, 'contract_version': API_VERSION}

    for operation in OPERATIONS:
        application.router.add_api_route(operation['path'], operation_endpoint(operation), methods=[operation['method']], name=operation['id'], route_class_override=ServiceRoute)
    application.openapi = canonical_openapi
    return application


app = create_app()
