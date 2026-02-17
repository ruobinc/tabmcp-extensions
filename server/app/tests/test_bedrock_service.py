"""BedrockService format conversion tests — safety net for refactoring."""
import pytest

from app.services.bedrock_format_converter import (
    convert_messages_to_bedrock,
    convert_bedrock_response,
)


class TestConvertMessagesToBedrock:
    def test_string_content(self):
        messages = [{"role": "user", "content": "hello"}]
        result = convert_messages_to_bedrock(messages)
        assert result == [{"role": "user", "content": [{"text": "hello"}]}]

    def test_tool_use_block(self):
        messages = [
            {
                "role": "assistant",
                "content": [
                    {"type": "tool_use", "id": "t1", "name": "list-views", "input": {"filter": "x"}},
                ],
            }
        ]
        result = convert_messages_to_bedrock(messages)
        tool_use = result[0]["content"][0]["toolUse"]
        assert tool_use["toolUseId"] == "t1"
        assert tool_use["name"] == "list-views"
        assert tool_use["input"] == {"filter": "x"}

    def test_tool_result_block(self):
        messages = [
            {
                "role": "user",
                "content": [
                    {"type": "tool_result", "tool_use_id": "t1", "content": "result text"},
                ],
            }
        ]
        result = convert_messages_to_bedrock(messages)
        tool_result = result[0]["content"][0]["toolResult"]
        assert tool_result["toolUseId"] == "t1"
        assert tool_result["content"] == [{"text": "result text"}]


class TestConvertBedrockResponse:
    def test_text_response(self):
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
        result = convert_bedrock_response(bedrock_response)
        assert result.content[0].type == "text"
        assert result.content[0].text == "hello world"
        assert result.role == "assistant"
        assert result.usage.input_tokens == 10
        assert result.usage.output_tokens == 5

    def test_tool_use_response(self):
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
        result = convert_bedrock_response(bedrock_response)
        assert result.content[0].type == "tool_use"
        assert result.content[0].name == "list-views"
        assert result.content[0].id == "t1"

    def test_content_block_to_dict(self):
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
        result = convert_bedrock_response(bedrock_response)
        block_dict = result.content[0].to_dict()
        assert block_dict == {"type": "text", "text": "hi"}
