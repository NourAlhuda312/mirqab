"""HTTP-owned failure policy using only existing Error codes and HTTP statuses.

This is not a shared domain/MCP exception contract. A composition adapter may
translate an implementation's own exceptions into ServiceFailure at this boundary.
"""

ERROR_POLICY: dict[str, tuple[int, str]] = {
    'AUTH_REQUIRED': (401, 'Reviewer access is required.'),
    'CONFLICT': (409, 'The record already has a different final decision.'),
    'NOT_IMPLEMENTED': (501, 'The requested service is not configured or implemented.'),
    'INVALID_ARGUMENT': (422, 'Arguments do not match the service requirements.'),
    'DATA_NOT_READY': (503, 'The selected data is not ready.'),
    'PROVIDER_UNAVAILABLE': (503, 'The service could not complete this request.'),
    'TIMEOUT': (503, 'The service did not complete within its time limit.'),
    'NOT_FOUND': (422, 'The requested record or selection could not be found.'),
    'INSUFFICIENT_EVIDENCE': (503, 'There is not enough evidence to complete this request.'),
}


class ServiceFailure(Exception):
    """An explicitly mapped HTTP-boundary failure; carries no public detail text."""

    def __init__(self, code: str):
        if code not in ERROR_POLICY:
            raise ValueError('Unsupported service failure code')
        self.code = code
        super().__init__(code)
