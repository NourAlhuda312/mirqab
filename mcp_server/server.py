"""Official Python MCP SDK v1.x stdio shell; all tools return explicit errors."""
import asyncio
import json
from uuid import uuid4
from mcp.server.lowlevel import Server, NotificationOptions
from mcp.server.models import InitializationOptions
from mcp.server.stdio import stdio_server
from mcp import types
from jsonschema import Draft202012Validator, FormatChecker, ValidationError
from shared.validation import ROOT

DECLARATIONS = json.loads((ROOT / "backend/app/schema/tools.json").read_text(encoding="utf-8"))["tools"]
server = Server("mirqab-scaffold")

@server.list_tools()
async def list_tools():
    return [types.Tool(**item) for item in DECLARATIONS]

@server.call_tool()
async def call_tool(name: str, arguments: dict):
    declaration = next((t for t in DECLARATIONS if t["name"] == name), None)
    code, message = "NOT_IMPLEMENTED", name + " is a scaffold only."
    if declaration is None:
        code, message = "NOT_FOUND", "Unknown tool."
    else:
        try:
            Draft202012Validator(declaration["inputSchema"], format_checker=FormatChecker()).validate(arguments)
        except ValidationError:
            code, message = "INVALID_ARGUMENT", "Arguments do not match the API schema."
    payload = {"error": {"code": code, "message": message, "request_id": str(uuid4())}}
    return types.CallToolResult(isError=True, content=[types.TextContent(type="text", text=json.dumps(payload))], structuredContent=payload)

async def main():
    async with stdio_server() as (read, write):
        await server.run(read, write, InitializationOptions(server_name="mirqab-scaffold", server_version="0.1.0", capabilities=server.get_capabilities(notification_options=NotificationOptions(), experimental_capabilities={})))

if __name__ == "__main__":
    asyncio.run(main())
