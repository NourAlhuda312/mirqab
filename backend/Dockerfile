FROM python:3.12-slim-bookworm
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
ARG INSTALL_RAG=0
COPY requirements-rag.txt .
RUN if [ "$INSTALL_RAG" = "1" ]; then pip install --no-cache-dir 'torch>=2.6,<3' --index-url https://download.pytorch.org/whl/cpu && pip install --no-cache-dir -r requirements-rag.txt; fi
COPY backend backend
COPY shared shared
COPY mcp_server mcp_server
COPY gis gis
COPY routing routing
COPY rag rag
COPY ai_engine ai_engine
CMD ["python", "-m", "uvicorn", "backend.app.runtime:create_runtime_app", "--factory", "--host", "0.0.0.0", "--port", "8000"]
