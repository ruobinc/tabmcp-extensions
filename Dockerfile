FROM python:3.13-bookworm

# システムツール
RUN apt-get update && apt-get install -y --no-install-recommends \
    git curl ca-certificates && \
    rm -rf /var/lib/apt/lists/*

# Node.js 22 (LTS)
RUN curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && \
    apt-get install -y nodejs && \
    rm -rf /var/lib/apt/lists/*

# uv (Python パッケージマネージャ)
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /usr/local/bin/

# Tableau MCP サーバーのビルド
RUN git clone https://github.com/tableau/tableau-mcp.git /opt/tableau-mcp && \
    cd /opt/tableau-mcp && \
    npm ci && \
    npm run build

# Python依存関係のインストール
WORKDIR /workspace/server
COPY server/pyproject.toml server/uv.lock ./
RUN uv sync --frozen

# 作業ディレクトリ
WORKDIR /workspace

EXPOSE 8000 8080
