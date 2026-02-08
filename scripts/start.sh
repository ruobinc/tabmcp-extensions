#!/usr/bin/env bash
set -euo pipefail

# フロントエンド（バックグラウンド）
cd /workspace/chatbot-extension
python3 -m http.server 8080 &

# バックエンド（フォアグラウンド）
cd /workspace/server
exec uv run fastapi dev app/main.py --port 8000 --host 0.0.0.0
