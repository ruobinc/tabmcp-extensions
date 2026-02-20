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

    def create_canvas(self, title: str, markdown_content: str, channel_id: str) -> dict:
        """Canvasを作成し、チャンネルメンバーに閲覧権を付与してpermalinkを返す"""
        logger.info(f"Creating Slack Canvas: {title}")
        resp = self._client.canvases_create(
            title=title,
            document_content={"type": "markdown", "markdown": markdown_content},
        )
        canvas_id = resp["canvas_id"]

        self._client.canvases_access_set(
            canvas_id=canvas_id,
            access_level="read",
            channel_ids=[channel_id],
        )

        permalink = None
        try:
            file_info = self._client.files_info(file=canvas_id)
            permalink = file_info["file"]["permalink"]
        except Exception as e:
            logger.warning(f"Failed to get Canvas permalink: {e}")

        return {"canvas_id": canvas_id, "permalink": permalink}
