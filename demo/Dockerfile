FROM node:22-bookworm-slim AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ENV VITE_API_BASE_URL=same-origin
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt
COPY backend backend
COPY ai_engine ai_engine
COPY gis gis
COPY routing routing
COPY shared shared
COPY mcp_server mcp_server
COPY rag rag
COPY scripts scripts
COPY database/migrations database/migrations
COPY demo demo
COPY data/manifest.json data/
COPY data/demo data/demo
COPY data/simulation data/simulation
COPY --from=web /app/frontend/dist frontend/dist
CMD ["python","-m","demo.server"]
