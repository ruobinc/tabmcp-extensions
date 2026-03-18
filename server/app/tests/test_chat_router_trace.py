from fastapi.testclient import TestClient

from app.main import create_app
import app.routers.chat as chat_router


def test_chat_route_returns_trace_events(monkeypatch):
    async def fake_connect(self):
        return True

    async def fake_process_chat(self, messages, tableau_context=None, dual_lens_enabled=False):
        assert dual_lens_enabled is False
        return "analysis result"

    def fake_get_trace_events(self):
        return [
            {
                "sequence": 1,
                "tool_name": "query-datasource",
                "query_text": "SELECT 1",
                "table_preview": {
                    "columns": ["a"],
                    "rows": [["1"]],
                },
                "total_rows": 1,
                "has_more": False,
                "status": "success",
                "error_message": None,
            }
        ]

    async def fake_cleanup(self):
        return None

    def fake_bedrock_init(self, *args, **kwargs):
        self.client = object()

    monkeypatch.setattr(chat_router.MCPService, "connect", fake_connect)
    monkeypatch.setattr(chat_router.MCPService, "process_chat_with_history", fake_process_chat)
    monkeypatch.setattr(chat_router.MCPService, "get_trace_events", fake_get_trace_events)
    monkeypatch.setattr(chat_router.MCPService, "cleanup", fake_cleanup)
    monkeypatch.setattr(chat_router.BedrockService, "__init__", fake_bedrock_init)

    app = create_app()
    client = TestClient(app)

    payload = {
        "messages": [{"role": "user", "content": "hello"}],
        "timestamp": "2026-02-15T00:00:00Z",
        "aws_region": "us-west-2",
        "aws_bearer_token": "token",
        "bedrock_model_id": "model",
        "max_tokens": 1000,
    }

    res = client.post("/api/chat", json=payload)

    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["trace"][0]["tool_name"] == "query-datasource"


def test_chat_route_returns_dual_lens(monkeypatch):
    async def fake_connect(self):
        return True

    async def fake_process_chat(self, messages, tableau_context=None, dual_lens_enabled=False):
        assert dual_lens_enabled is True
        return "analysis result"

    def fake_get_trace_events(self):
        return []

    def fake_get_dual_lens_payload(self):
        return {
            "executive": {
                "tldr": ["a", "b", "c"],
                "key_facts": [{"text": "f1", "status": "confirmed"}],
                "recommended_actions": [
                    {"action": "x", "impact_reason": "r"},
                    {"action": "y", "impact_reason": "r2"},
                ],
            },
            "analyst": {"claims": []},
        }

    async def fake_cleanup(self):
        return None

    def fake_bedrock_init(self, *args, **kwargs):
        self.client = object()

    monkeypatch.setattr(chat_router.MCPService, "connect", fake_connect)
    monkeypatch.setattr(chat_router.MCPService, "process_chat_with_history", fake_process_chat)
    monkeypatch.setattr(chat_router.MCPService, "get_trace_events", fake_get_trace_events)
    monkeypatch.setattr(chat_router.MCPService, "get_dual_lens_payload", fake_get_dual_lens_payload)
    monkeypatch.setattr(chat_router.MCPService, "cleanup", fake_cleanup)
    monkeypatch.setattr(chat_router.BedrockService, "__init__", fake_bedrock_init)

    app = create_app()
    client = TestClient(app)

    payload = {
        "messages": [{"role": "user", "content": "hello"}],
        "timestamp": "2026-02-15T00:00:00Z",
        "aws_region": "us-west-2",
        "aws_bearer_token": "token",
        "bedrock_model_id": "model",
        "max_tokens": 1000,
        "response_mode": "executive",
    }

    res = client.post("/api/chat", json=payload)

    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["dual_lens"]["executive"]["tldr"][0] == "a"
