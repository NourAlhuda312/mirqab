"""Explicit, HTTP-owned bridge for reviewing the first domain service batch."""
from collections.abc import Iterable
from backend.app.errors import ERROR_POLICY, ServiceFailure
from backend.app.services import MirqabServices

FIRST_BATCH_OPERATIONS = frozenset({'list_datasets', 'search_assets', 'create_observation'})


class FirstBatchServices:
    """Translate one explicitly supplied domain exception without changing it.

    Only catalogue reading is enabled by default. Search/submission require a
    separate explicit opt-in after their compatibility gates have been reviewed.
    """

    def __init__(self, implementation: MirqabServices, domain_error_type: type[Exception],
                 *, enabled_operations: Iterable[str] = ('list_datasets',)):
        if domain_error_type is Exception or not isinstance(domain_error_type, type) or not issubclass(domain_error_type, Exception):
            raise TypeError('Supply the concrete domain exception type')
        enabled = frozenset(enabled_operations)
        if not enabled <= FIRST_BATCH_OPERATIONS:
            raise ValueError('Only the first three domain operations may be enabled here')
        self.implementation = implementation
        self.domain_error_type = domain_error_type
        self.enabled_operations = enabled

    async def execute(self, operation: str, arguments: dict) -> dict:
        if operation not in self.enabled_operations:
            raise NotImplementedError
        try:
            return await self.implementation.execute(operation, arguments)
        except self.domain_error_type as exc:
            code = getattr(exc, 'code', None)
            if not isinstance(code, str) or code not in ERROR_POLICY:
                code = 'PROVIDER_UNAVAILABLE'
            # Do not expose source error text, SQL details or DSNs to clients.
            raise ServiceFailure(code) from None
