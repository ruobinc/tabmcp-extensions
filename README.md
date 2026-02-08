# tabmcp-extensions-fastapi

Tableau Desktop向けAIチャットボット拡張機能（FastAPI + AWS Bedrock）

## サーバー起動

### 1. FastAPIサーバー
```bash
uv run fastapi dev app/main.py --port 8000
```

### 2. HTTPサーバー
```bash
python3 -m http.server 8080
```
http://localhost:8080/index.html

## Tableau Desktopで使用

1. 両方のサーバーを起動
2. Tableau: **Dashboard > Extensions > Add Extension...**
3. `chatbot-extension/manifest.trex`を選択

## 設定

### chatbot-extension/chatService.js
```javascript
const config = {
  baseUrl: "http://localhost:8000/api",
  awsRegion: "us-west-2",
  awsBearerToken: "...",
  bedrockModelId: "...",
  maxTokens: 10000
};
```

### server/.env
AWS Bedrock認証情報とTableau MCP設定を記載

## ライセンス

MIT License - Copyright 2025 Ruobin Chang