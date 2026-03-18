"""Slackモデルのバリデーションテスト"""

from app.models.slack import SlackSendRequest, SlackChannel, SlackChannelsResponse, SlackSendResponse, SlackCanvasRequest, SlackCanvasResponse


class TestSlackSendRequest:
    def test_valid_request(self):
        req = SlackSendRequest(channel_id="C12345", text="Hello")
        assert req.channel_id == "C12345"
        assert req.text == "Hello"

    def test_empty_text_allowed(self):
        """空文字でもバリデーション通過（Slack API側でエラーになる）"""
        req = SlackSendRequest(channel_id="C12345", text="")
        assert req.text == ""


class TestSlackChannel:
    def test_valid_channel(self):
        ch = SlackChannel(id="C12345", name="general")
        assert ch.id == "C12345"
        assert ch.name == "general"


class TestSlackChannelsResponse:
    def test_with_channels(self):
        resp = SlackChannelsResponse(
            channels=[SlackChannel(id="C1", name="general")],
            success=True,
        )
        assert len(resp.channels) == 1
        assert resp.success is True

    def test_empty_channels(self):
        resp = SlackChannelsResponse(channels=[], success=True)
        assert resp.channels == []


class TestSlackSendResponse:
    def test_success(self):
        resp = SlackSendResponse(ok=True, error=None)
        assert resp.ok is True

    def test_error(self):
        resp = SlackSendResponse(ok=False, error="channel_not_found")
        assert resp.error == "channel_not_found"


class TestSlackCanvasRequest:
    def test_valid_request(self):
        req = SlackCanvasRequest(
            title="AI分析レポート",
            markdown_content="# テスト",
            channel_id="C123",
        )
        assert req.title == "AI分析レポート"
        assert req.markdown_content == "# テスト"
        assert req.channel_id == "C123"


class TestSlackCanvasResponse:
    def test_success_response(self):
        resp = SlackCanvasResponse(
            success=True, canvas_id="F123", permalink="https://slack.com/files/F123"
        )
        assert resp.success is True
        assert resp.canvas_id == "F123"
        assert resp.permalink == "https://slack.com/files/F123"
        assert resp.error is None

    def test_error_response(self):
        resp = SlackCanvasResponse(success=False, error="Canvas creation failed")
        assert resp.success is False
        assert resp.canvas_id is None
        assert resp.permalink is None
