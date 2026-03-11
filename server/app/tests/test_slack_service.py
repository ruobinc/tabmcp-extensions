"""SlackServiceのユニットテスト"""

import pytest
from unittest.mock import patch, MagicMock
from app.services.slack_service import SlackService, _sanitize_markdown_for_canvas

FAKE_TOKEN = "xoxb-test-token"


class TestGetChannels:
    def test_returns_channel_list(self):
        """パブリックチャンネル一覧を取得できること"""
        mock_client = MagicMock()
        mock_client.conversations_list.return_value = {
            "ok": True,
            "channels": [
                {"id": "C1", "name": "general"},
                {"id": "C2", "name": "random"},
            ],
        }

        with patch("app.services.slack_service.os.getenv", return_value=FAKE_TOKEN), \
             patch("app.services.slack_service.WebClient", return_value=mock_client):
            service = SlackService()
            channels = service.get_channels()

        assert channels == [
            {"id": "C1", "name": "general"},
            {"id": "C2", "name": "random"},
        ]
        mock_client.conversations_list.assert_called_once_with(
            types="public_channel", exclude_archived=True, limit=200
        )

    def test_empty_channels(self):
        """チャンネルが0件の場合"""
        mock_client = MagicMock()
        mock_client.conversations_list.return_value = {
            "ok": True,
            "channels": [],
        }

        with patch("app.services.slack_service.os.getenv", return_value=FAKE_TOKEN), \
             patch("app.services.slack_service.WebClient", return_value=mock_client):
            service = SlackService()
            channels = service.get_channels()

        assert channels == []

    def test_no_token_raises(self):
        """SLACK_BOT_TOKEN未設定の場合、ValueErrorを投げること"""
        with patch("app.services.slack_service.os.getenv", return_value=None):
            with pytest.raises(ValueError, match="SLACK_BOT_TOKEN"):
                SlackService()


class TestSendMessage:
    def test_send_success(self):
        """メッセージ投稿が成功すること"""
        mock_client = MagicMock()
        mock_client.chat_postMessage.return_value = {"ok": True}

        with patch("app.services.slack_service.os.getenv", return_value=FAKE_TOKEN), \
             patch("app.services.slack_service.WebClient", return_value=mock_client):
            service = SlackService()
            result = service.send_message("C1", "Hello Slack!")

        assert result["ok"] is True
        mock_client.chat_postMessage.assert_called_once_with(
            channel="C1", text="Hello Slack!"
        )

    def test_send_failure(self):
        """Slack APIエラー時にSlackApiErrorが伝播すること"""
        from slack_sdk.errors import SlackApiError

        mock_client = MagicMock()
        mock_client.chat_postMessage.side_effect = SlackApiError(
            message="channel_not_found",
            response=MagicMock(data={"ok": False, "error": "channel_not_found"}),
        )

        with patch("app.services.slack_service.os.getenv", return_value=FAKE_TOKEN), \
             patch("app.services.slack_service.WebClient", return_value=mock_client):
            service = SlackService()
            with pytest.raises(SlackApiError):
                service.send_message("C_INVALID", "test")


class TestSanitizeMarkdownForCanvas:
    def test_bullet_inside_ordered_list(self):
        """番号付きリスト内の箇条書きが番号付きサブリストに変換される"""
        md = "1. 売上分析\n   - 前年比10%増\n   - 東京エリアが最多\n2. 推奨アクション"
        result = _sanitize_markdown_for_canvas(md)
        assert result == "1. 売上分析\n   1. 前年比10%増\n   1. 東京エリアが最多\n2. 推奨アクション"

    def test_ordered_inside_bullet_list(self):
        """箇条書きリスト内の番号付きが箇条書きサブリストに変換される"""
        md = "- 概要\n   1. 詳細A\n   2. 詳細B\n- 次項"
        result = _sanitize_markdown_for_canvas(md)
        assert result == "- 概要\n   - 詳細A\n   - 詳細B\n- 次項"

    def test_same_type_nesting_unchanged(self):
        """同じ種類のネストはそのまま"""
        md = "1. 親\n   1. 子\n- 親\n   - 子"
        result = _sanitize_markdown_for_canvas(md)
        assert result == md

    def test_no_list_unchanged(self):
        """リストのないMarkdownはそのまま"""
        md = "# 見出し\n\nテキスト段落\n\n```python\nprint('hello')\n```"
        result = _sanitize_markdown_for_canvas(md)
        assert result == md

    def test_empty_line_resets_context(self):
        """空行でリストコンテキストがリセットされる"""
        md = "1. 番号\n\n- 箇条書き\n   1. これは箇条書き内なので変換"
        result = _sanitize_markdown_for_canvas(md)
        assert result == "1. 番号\n\n- 箇条書き\n   - これは箇条書き内なので変換"

    def test_asterisk_and_plus_markers(self):
        """* と + マーカーも変換対象"""
        md = "1. 親\n   * 子A\n   + 子B"
        result = _sanitize_markdown_for_canvas(md)
        assert result == "1. 親\n   1. 子A\n   1. 子B"

    def test_parenthesis_numbered_list(self):
        """1) 形式の番号付きリストも認識する"""
        md = "1) 親\n   - 子"
        result = _sanitize_markdown_for_canvas(md)
        assert result == "1) 親\n   1. 子"

    def test_h4_downgraded_to_h3(self):
        """h4以上の見出しがh3に降格される"""
        md = "## 概要\n\n#### 詳細セクション\n\n##### さらに深い\n\nテキスト"
        result = _sanitize_markdown_for_canvas(md)
        assert result == "## 概要\n\n### 詳細セクション\n\n### さらに深い\n\nテキスト"

    def test_h1_h2_h3_unchanged(self):
        """h1〜h3はそのまま"""
        md = "# H1\n## H2\n### H3"
        result = _sanitize_markdown_for_canvas(md)
        assert result == md


class TestCreateCanvas:
    def test_create_canvas_success(self):
        """Canvas作成 → アクセス権設定 → permalink取得の正常フロー"""
        mock_client = MagicMock()
        mock_client.canvases_create.return_value = {"ok": True, "canvas_id": "F_CANVAS_1"}
        mock_client.canvases_access_set.return_value = {"ok": True}
        mock_client.files_info.return_value = {
            "ok": True,
            "file": {"permalink": "https://workspace.slack.com/files/U1/F_CANVAS_1/title"},
        }

        with patch("app.services.slack_service.os.getenv", return_value=FAKE_TOKEN), \
             patch("app.services.slack_service.WebClient", return_value=mock_client):
            service = SlackService()
            result = service.create_canvas("レポート", "# 内容", "C_CH1")

        assert result["canvas_id"] == "F_CANVAS_1"
        assert result["permalink"] == "https://workspace.slack.com/files/U1/F_CANVAS_1/title"
        mock_client.canvases_create.assert_called_once_with(
            title="レポート",
            document_content={"type": "markdown", "markdown": "# 内容"},
        )
        mock_client.canvases_access_set.assert_called_once_with(
            canvas_id="F_CANVAS_1",
            access_level="read",
            channel_ids=["C_CH1"],
        )

    def test_create_canvas_permalink_fallback(self):
        """files_info失敗時はpermalinkがNoneで返ること"""
        mock_client = MagicMock()
        mock_client.canvases_create.return_value = {"ok": True, "canvas_id": "F_CANVAS_2"}
        mock_client.canvases_access_set.return_value = {"ok": True}
        mock_client.files_info.side_effect = Exception("files_info failed")

        with patch("app.services.slack_service.os.getenv", return_value=FAKE_TOKEN), \
             patch("app.services.slack_service.WebClient", return_value=mock_client):
            service = SlackService()
            result = service.create_canvas("タイトル", "本文", "C_CH1")

        assert result["canvas_id"] == "F_CANVAS_2"
        assert result["permalink"] is None

    def test_create_canvas_api_error(self):
        """Canvas作成自体が失敗した場合にSlackApiErrorが伝播すること"""
        from slack_sdk.errors import SlackApiError

        mock_client = MagicMock()
        mock_client.canvases_create.side_effect = SlackApiError(
            message="missing_scope",
            response=MagicMock(data={"ok": False, "error": "missing_scope"}),
        )

        with patch("app.services.slack_service.os.getenv", return_value=FAKE_TOKEN), \
             patch("app.services.slack_service.WebClient", return_value=mock_client):
            service = SlackService()
            with pytest.raises(SlackApiError):
                service.create_canvas("タイトル", "本文", "C_CH1")
