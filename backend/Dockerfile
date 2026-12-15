FROM python:3.12-slim-bookworm
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
COPY shared shared
COPY mcp_server mcp_server
COPY gis gis
COPY routing routing
COPY rag rag
COPY ai_engine ai_engine
CMD ["python", "-m", "uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
