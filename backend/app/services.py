"""Service interface shared by the API and MCP transports."""
from typing import Protocol, Any

class MirqabServices(Protocol):
    async def execute(self, operation: str, arguments: dict[str, Any]) -> dict[str, Any]:
        """Return the operation's structured success envelope, or raise a typed error."""
        ...
