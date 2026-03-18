# Tableau MCP Analysis Bot

AI chatbot extension for Tableau Desktop. Chat with AI to analyze your dashboard data using [Tableau MCP](https://github.com/tableau/tableau-mcp).

Built with FastAPI + AWS Bedrock (Claude) + Tableau Extensions API.

## Features

- **MCP-powered analysis** — AI iteratively queries Tableau data via MCP tools
- **Dual-Lens views** — Executive summary and Analyst deep-dive for every response
- **Slack integration** — Export analysis as Slack Canvases

## Getting Started

```bash
# Backend
cd server && uv sync && uv run fastapi dev app/main.py --port 8000

# Frontend
cd chatbot-extension && python3 -m http.server 8080
```

Or use Docker:

```bash
docker compose up --build
```

Then in Tableau Desktop: **Dashboard > Extensions > Add Extension...** → select `chatbot-extension/manifest.trex`

## Configuration

Copy `server/.env.example` to `server/.env` and set your credentials. See the template for details.

## License

MIT
