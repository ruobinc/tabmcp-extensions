"""Slack API クライアント — チャンネル一覧取得・メッセージ投稿"""

import os
import re
from slack_sdk import WebClient
from slack_sdk.errors import SlackApiError
from ..core.logging import get_api_logger

logger = get_api_logger()


def _sanitize_markdown_for_canvas(md: str) -> str:
    """Slack Canvas APIが受け付けないMarkdownパターンを変換する。

    - 番号付きリスト内のネスト箇条書き（bullet within numbered list）を
      同じ種類のサブ番号付きリストに統一する
    - 箇条書きリスト内のネスト番号付きリストも同様に統一する
    - h4以上の見出し（####〜）をh3に降格（Slack Canvas APIはh1〜h3のみ対応）
    """
    # h4以上の見出しをh3に降格
    md = re.sub(r"^#{4,}\s", "### ", md, flags=re.MULTILINE)

    lines = md.split("\n")
    result: list[str] = []

    # 直近の最外リスト種別を追跡
    outer_list_type: str | None = None  # "ordered" or "bullet"

    for line in lines:
        # 番号付きリスト行（先頭 or インデントなし）
        if re.match(r"^\d+[\.\)]\s", line):
            outer_list_type = "ordered"
            result.append(line)
            continue

        # 箇条書きリスト行（先頭 or インデントなし）
        if re.match(r"^[-*+]\s", line):
            outer_list_type = "bullet"
            result.append(line)
            continue

        # インデントされたリスト行（ネストされた子項目）
        nested_bullet = re.match(r"^(\s+)([-*+])\s(.*)$", line)
        nested_ordered = re.match(r"^(\s+)(\d+[\.\)])\s(.*)$", line)

        if nested_bullet and outer_list_type == "ordered":
            # 番号付きリスト内の箇条書き → 番号付きサブリストに変換
            indent = nested_bullet.group(1)
            content = nested_bullet.group(3)
            result.append(f"{indent}1. {content}")
            continue

        if nested_ordered and outer_list_type == "bullet":
            # 箇条書きリスト内の番号付き → 箇条書きサブリストに変換
            indent = nested_ordered.group(1)
            content = nested_ordered.group(3)
            result.append(f"{indent}- {content}")
            continue

        # リスト以外の行（空行含む）でリストコンテキストをリセット
        if not line.strip():
            outer_list_type = None

        result.append(line)

    return "\n".join(result)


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
        sanitized = _sanitize_markdown_for_canvas(markdown_content)
        resp = self._client.canvases_create(
            title=title,
            document_content={"type": "markdown", "markdown": sanitized},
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
