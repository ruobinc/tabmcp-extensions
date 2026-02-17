"""Bedrock ⇔ Anthropic format converters and data classes."""
from typing import List, Dict, Any


class ContentBlock:
    """Anthropic-compatible content block."""
    def __init__(self, block_type: str, **kwargs):
        self.type = block_type
        self._kwargs = kwargs
        for key, value in kwargs.items():
            setattr(self, key, value)

    def to_dict(self) -> dict:
        result = {"type": self.type}
        result.update(self._kwargs)
        return result


class Usage:
    """Anthropic-compatible usage info."""
    def __init__(self, input_tokens: int, output_tokens: int):
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens


class Message:
    """Anthropic-compatible response message."""
    _STOP_REASON_MAP = {
        "end_turn": "end_turn",
        "tool_use": "tool_use",
        "max_tokens": "max_tokens",
        "stop_sequence": "stop_sequence",
    }

    def __init__(self, content, role: str, stop_reason: str, usage: Usage):
        self.content = content
        self.role = role
        self.stop_reason = self._STOP_REASON_MAP.get(stop_reason, "end_turn")
        self.usage = usage


def convert_messages_to_bedrock(messages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Anthropic形式のメッセージをBedrock Converse API形式に変換"""
    bedrock_messages = []

    for msg in messages:
        role = msg.get("role")
        content = msg.get("content")

        if isinstance(content, str):
            bedrock_messages.append({"role": role, "content": [{"text": content}]})
        elif isinstance(content, list):
            converted_content = []
            for block in content:
                if hasattr(block, "to_dict"):
                    block = block.to_dict()

                if isinstance(block, dict):
                    block_type = block.get("type")
                    if block_type == "text":
                        converted_content.append({"text": block.get("text", "")})
                    elif block_type == "tool_use":
                        converted_content.append({
                            "toolUse": {
                                "toolUseId": block.get("id"),
                                "name": block.get("name"),
                                "input": block.get("input", {}),
                            }
                        })
                    elif block_type == "tool_result":
                        tool_result_content = block.get("content")
                        if isinstance(tool_result_content, str):
                            result_content = [{"text": tool_result_content}]
                        elif isinstance(tool_result_content, list):
                            result_content = [{"text": str(item)} for item in tool_result_content]
                        else:
                            result_content = [{"text": str(tool_result_content)}]
                        converted_content.append({
                            "toolResult": {
                                "toolUseId": block.get("tool_use_id"),
                                "content": result_content,
                            }
                        })
                else:
                    converted_content.append({"text": str(block)})
            bedrock_messages.append({"role": role, "content": converted_content})

    return bedrock_messages


def convert_tools_to_bedrock(tools: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Anthropic tools形式をBedrock toolConfig形式に変換"""
    return [
        {
            "toolSpec": {
                "name": tool.get("name"),
                "description": tool.get("description", ""),
                "inputSchema": {"json": tool.get("input_schema", {})},
            }
        }
        for tool in tools
    ]


def convert_bedrock_response(bedrock_response: Dict[str, Any]) -> Message:
    """Bedrock Converse APIのレスポンスをAnthropic形式に変換"""
    output_message = bedrock_response.get("output", {}).get("message", {})
    usage_info = bedrock_response.get("usage", {})
    stop_reason = bedrock_response.get("stopReason")

    anthropic_content = []
    for block in output_message.get("content", []):
        if "text" in block:
            anthropic_content.append(ContentBlock("text", text=block["text"]))
        elif "toolUse" in block:
            tool_use = block["toolUse"]
            anthropic_content.append(
                ContentBlock(
                    "tool_use",
                    id=tool_use.get("toolUseId"),
                    name=tool_use.get("name"),
                    input=tool_use.get("input", {}),
                )
            )

    usage = Usage(
        input_tokens=usage_info.get("inputTokens", 0),
        output_tokens=usage_info.get("outputTokens", 0),
    )

    return Message(
        content=anthropic_content,
        role=output_message.get("role", "assistant"),
        stop_reason=stop_reason,
        usage=usage,
    )
