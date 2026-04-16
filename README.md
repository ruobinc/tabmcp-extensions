# Tableau MCP Analysis Bot

AI chatbot extension for Tableau Desktop. Chat with AI to analyze your dashboard data using [Tableau MCP](https://github.com/tableau/tableau-mcp).

Built with FastAPI + AWS Bedrock (Claude) + Tableau Extensions API.

## Features

- **MCP-powered analysis** — AI iteratively queries Tableau data via MCP tools
- **Dual-Lens views** — Executive summary and Analyst deep-dive for every response
- **Slack integration** — Export analysis as Slack Canvases

## Getting Started

```bash
docker compose up --build
```

Then in Tableau Desktop: **Dashboard > Extensions > Add Extension...** → select `chatbot-extension/manifest.trex`

## Configuration

Copy `server/.env.example` to `server/.env` and set your credentials. See the template for details.
