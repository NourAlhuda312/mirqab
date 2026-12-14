"""HTTP composition point; domain implementations remain outside this module."""
from fastapi import Request
from backend.app.services import MirqabServices


def get_services(request: Request) -> MirqabServices | None:
    """Resolve only the instance explicitly attached to this application.

    This does not construct services, import domain implementations, access data,
    or enable fixtures. FastAPI dependency overrides can replace it in tests.
    """
    return request.app.state.mirqab_services
