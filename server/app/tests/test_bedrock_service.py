"""BedrockService format conversion tests — safety net for refactoring."""
from unittest.mock import patch, MagicMock
import pytest

from app.services.bedrock_service import BedrockService


def _make_service():
    """Create BedrockService with mocked boto3 client."""
    with patch("app.services.bedrock_service.boto3") as mock_boto3:
        mock_client = MagicMock()
        mock_boto3.client.return_value = mock_client
        service = BedrockService(
            aws_region="us-east-2",
            aws_bearer_token="dummy-token",
            bedrock_model_id="us.anthropic.claude-sonnet-4-5-20250929-v1:0",
            max_tokens=4096,
        )
        return service, mock_client


class TestConvertMessagesToBedrock:
    def test_string_content(self):
        service, _ = _make_service()
        messages = [{"role": "user", "content": "hello"}]
        result = service._convert_messages_to_bedrock_format(messages)
        assert result == [{"role": "user", "content": [{"text": "hello"}]}]

    def test_tool_use_block(self):
        service, _ = _make_service()
        messages = [
            {
                "role": "assistant",
                "content": [
                    {"type": "tool_use", "id": "t1", "name": "list-views", "input": {"filter": "x"}},
                ],
            }
        ]
        result = service._convert_messages_to_bedrock_format(messages)
        tool_use = result[0]["content"][0]["toolUse"]
        assert tool_use["toolUseId"] == "t1"
        assert tool_use["name"] == "list-views"
        assert tool_use["input"] == {"filter": "x"}

    def test_tool_result_block(self):
        service, _ = _make_service()
        messages = [
            {
                "role": "user",
                "content": [
                    {"type": "tool_result", "tool_use_id": "t1", "content": "result text"},
                ],
            }
        ]
        result = service._convert_messages_to_bedrock_format(messages)
        tool_result = result[0]["content"][0]["toolResult"]
        assert tool_result["toolUseId"] == "t1"
        assert tool_result["content"] == [{"text": "result text"}]


class TestConvertBedrockResponse:
    def test_text_response(self):
        service, _ = _make_service()
        bedrock_response = {
            "output": {
                "message": {
                    "role": "assistant",
                    "content": [{"text": "hello world"}],
                }
            },
            "usage": {"inputTokens": 10, "outputTokens": 5},
            "stopReason": "end_turn",
        }
        result = service._convert_bedrock_response_to_anthropic_format(bedrock_response)
        assert result.content[0].type == "text"
        assert result.content[0].text == "hello world"
        assert result.role == "assistant"
        assert result.usage.input_tokens == 10
        assert result.usage.output_tokens == 5

    def test_tool_use_response(self):
        service, _ = _make_service()
        bedrock_response = {
            "output": {
                "message": {
                    "role": "assistant",
                    "content": [
                        {"toolUse": {"toolUseId": "t1", "name": "list-views", "input": {"filter": "x"}}},
                    ],
                }
            },
            "usage": {"inputTokens": 10, "outputTokens": 5},
            "stopReason": "tool_use",
        }
        result = service._convert_bedrock_response_to_anthropic_format(bedrock_response)
        assert result.content[0].type == "tool_use"
        assert result.content[0].name == "list-views"
        assert result.content[0].id == "t1"

    def test_content_block_to_dict(self):
        service, _ = _make_service()
        bedrock_response = {
            "output": {
                "message": {
                    "role": "assistant",
                    "content": [{"text": "hi"}],
                }
            },
            "usage": {"inputTokens": 1, "outputTokens": 1},
            "stopReason": "end_turn",
        }
        result = service._convert_bedrock_response_to_anthropic_format(bedrock_response)
        block_dict = result.content[0].to_dict()
        assert block_dict == {"type": "text", "text": "hi"}
