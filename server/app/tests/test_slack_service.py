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
