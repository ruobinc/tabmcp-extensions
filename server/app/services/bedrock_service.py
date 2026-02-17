from typing import List, Dict, Any
import time
import os
import boto3

from ..core.logging import get_bedrock_logger
from .bedrock_format_converter import (
    convert_messages_to_bedrock,
    convert_tools_to_bedrock,
    convert_bedrock_response,
)


class BedrockService:
    def __init__(
        self,
        aws_region: str,
        aws_bearer_token: str,
        bedrock_model_id: str,
        max_tokens: int
    ):
        self.aws_region = aws_region
        self.bedrock_model_id = bedrock_model_id
        self.max_tokens = max_tokens
        self.logger = get_bedrock_logger()

        # Bearer Tokenを環境変数に設定（boto3が自動読み込み）
        os.environ['AWS_BEARER_TOKEN_BEDROCK'] = aws_bearer_token

        # boto3クライアント初期化
        self.client = boto3.client(
            service_name="bedrock-runtime",
            region_name=aws_region
        )

    def create_message(
        self,
        messages: List[Dict[str, Any]],
        tools: List[Dict[str, Any]] = None,
        system: str = None
    ):
        """Anthropic Bedrock API呼び出し（boto3 Converse API経由）"""
        start_time = time.time()
        message_count = len(messages)
        has_tools = bool(tools)
        has_system = bool(system)

        self.logger.info(
            "Creating Bedrock message",
            extra={
                "message_count": message_count,
                "has_tools": has_tools,
                "has_system": has_system,
                "model": self.bedrock_model_id,
                "max_tokens": self.max_tokens
            }
        )

        # メッセージフォーマット変換
        bedrock_messages = convert_messages_to_bedrock(messages)

        params = {
            "modelId": self.bedrock_model_id,
            "messages": bedrock_messages,
            "inferenceConfig": {
                "maxTokens": self.max_tokens
            }
        }

        if system:
            params["system"] = [{"text": system}]

        if tools:
            params["toolConfig"] = {
                "tools": convert_tools_to_bedrock(tools)
            }
            self.logger.debug(f"Using {len(tools)} tools", extra={"tool_count": len(tools)})

        try:
            response = self.client.converse(**params)
            duration = time.time() - start_time

            # レスポンス情報をログ
            usage = response.get('usage', {})
            response_info = {
                "duration": duration,
                "input_tokens": usage.get('inputTokens', 0),
                "output_tokens": usage.get('outputTokens', 0),
                "stop_reason": response.get('stopReason', 'unknown')
            }

            self.logger.info("Bedrock API call completed", extra=response_info)

            # Anthropic互換形式に変換して返却
            return convert_bedrock_response(response)

        except Exception as e:
            duration = time.time() - start_time
            self.logger.error(
                "Bedrock API call failed",
                extra={"error": str(e), "duration": duration}
            )
            raise
