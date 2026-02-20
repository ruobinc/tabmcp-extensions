"""SlackServiceのユニットテスト"""

import pytest
from unittest.mock import patch, MagicMock
from app.services.slack_service import SlackService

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
