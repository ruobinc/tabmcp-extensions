"""Slack API クライアント — チャンネル一覧取得・メッセージ投稿"""

import os
from slack_sdk import WebClient
from slack_sdk.errors import SlackApiError
from ..core.logging import get_api_logger

logger = get_api_logger()


class SlackService:
    """Slack Bot Token を使ってチャンネル操作・メッセージ投稿を行う"""

    def __init__(self):
        token = os.getenv("SLACK_BOT_TOKEN")
        if not token:
            raise ValueError("SLACK_BOT_TOKEN environment variable is not set")
        self._client = WebClient(token=token)

    def get_channels(self) -> list[dict]:
        """パブリックチャンネル一覧を取得"""
        resp = self._client.conversations_list(
            types="public_channel", exclude_archived=True, limit=200
        )
        return [
            {"id": ch["id"], "name": ch["name"]}
            for ch in resp.get("channels", [])
        ]

    def send_message(self, channel_id: str, text: str) -> dict:
        """指定チャンネルにメッセージを投稿"""
        logger.info(f"Sending Slack message to {channel_id}")
        resp = self._client.chat_postMessage(channel=channel_id, text=text)
        return {"ok": resp.get("ok", False)}
