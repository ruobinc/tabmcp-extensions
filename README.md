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

## チャット応答フォーマット

`/api/chat` は従来の `message` と `trace` に加えて、任意で `dual_lens` を返します。

```json
{
  "message": "分析結果テキスト",
  "timestamp": "2026-02-15T00:00:00Z",
  "success": true,
  "trace": [],
  "dual_lens": {
    "executive": {
      "tldr": ["...", "...", "..."],
      "key_facts": [
        { "text": "...", "status": "confirmed" },
        { "text": "...", "status": "hypothesis" }
      ],
      "recommended_actions": [
        { "action": "...", "impact_reason": "..." },
        { "action": "...", "impact_reason": "..." }
      ]
    },
    "analyst": {
      "claims": [
        {
          "text": "...",
          "status": "confirmed",
          "evidence": [
            {
              "trace_sequence": 1,
              "row_refs": [1, 2],
              "query_snippet": "SELECT ..."
            }
          ]
        }
      ]
    }
  }
}
```

- UI は `dual_lens` がある場合、Botメッセージを `Executive / Analyst` タブで表示します（初期表示は `Executive`）。
- `status: "hypothesis"` は「要検証」を意味します。
- 既存の分析トレースパネルはそのまま利用できます。
- `dual_lens` が無い応答は従来どおり markdown メッセージとして表示されます。

## ライセンス

MIT License - Copyright 2025 Ruobin Chang
