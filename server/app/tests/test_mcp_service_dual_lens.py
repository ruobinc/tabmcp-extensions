from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.config.settings import Settings
from app.services.mcp_service import MCPService


def _make_settings() -> Settings:
    with patch.dict("os.environ", {}, clear=False):
        return Settings()


class _TextBlock:
    def __init__(self, text: str):
        self.type = "text"
        self.text = text


class _Response:
    def __init__(self, text: str):
        self.content = [_TextBlock(text)]


def test_set_dual_lens_payload_uses_bedrock_response_when_json_valid():
    service = MCPService(_make_settings())
    service.set_bedrock_service(MagicMock())
    service.bedrock_service.create_message.return_value = _Response(
        '{"executive":{"tldr":["a"],"key_facts":[{"text":"f1","status":"confirmed"}],"recommended_actions":[{"action":"x","impact_reason":"r"},{"action":"y","impact_reason":"r2"}]},"analyst":{"claims":[]}}'
    )

    service.set_dual_lens_payload("analysis", trace_events=[])
    out = service.get_dual_lens_payload()

    assert out is not None
    assert out["executive"]["tldr"][0] == "a"
    assert len(out["executive"]["recommended_actions"]) == 2


def test_set_dual_lens_payload_falls_back_when_model_output_invalid():
    service = MCPService(_make_settings())
    service.set_bedrock_service(MagicMock())
    service.bedrock_service.create_message.return_value = _Response("not-json")

    service.set_dual_lens_payload("分析テキスト", trace_events=[])
    out = service.get_dual_lens_payload()

    assert out is not None
    assert out["executive"]["key_facts"][0]["status"] == "hypothesis"
    assert len(out["executive"]["recommended_actions"]) == 2


@pytest.mark.asyncio
async def test_process_chat_with_history_skips_dual_lens_when_disabled():
    service = MCPService(_make_settings())
    service._is_connected = False
    service._simple_chat_fallback = AsyncMock(return_value="ok")
    service.set_dual_lens_payload = MagicMock()

    result = await service.process_chat_with_history(
        messages=[{"role": "user", "content": "hello"}],
        dual_lens_enabled=False,
    )

    assert result == "ok"
    service.set_dual_lens_payload.assert_not_called()


@pytest.mark.asyncio
async def test_process_chat_with_history_generates_dual_lens_when_enabled():
    service = MCPService(_make_settings())
    service._is_connected = False
    service._simple_chat_fallback = AsyncMock(return_value="ok")
    service.set_dual_lens_payload = MagicMock()

    result = await service.process_chat_with_history(
        messages=[{"role": "user", "content": "hello"}],
        dual_lens_enabled=True,
    )

    assert result == "ok"
    service.set_dual_lens_payload.assert_called_once()
