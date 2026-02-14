from fastapi import APIRouter
from ..models.slack import (
    SlackSendRequest,
    SlackSendResponse,
    SlackChannelsResponse,
    SlackChannel,
)
from ..services.slack_service import SlackService
from ..core.logging import get_api_logger

router = APIRouter(prefix="/api/slack", tags=["slack"])
logger = get_api_logger()


@router.post("/channels", response_model=SlackChannelsResponse)
async def list_channels() -> SlackChannelsResponse:
    """Botが投稿可能なパブリックチャンネル一覧を取得"""
    try:
        service = SlackService()
        items = service.get_channels()
        channels = [SlackChannel(id=ch["id"], name=ch["name"]) for ch in items]
        return SlackChannelsResponse(channels=channels, success=True)
    except ValueError as e:
        logger.error(f"Slack configuration error: {e}")
        return SlackChannelsResponse(channels=[], success=False)
    except Exception as e:
        logger.error(f"Failed to fetch Slack channels: {e}", exc_info=True)
        return SlackChannelsResponse(channels=[], success=False)


@router.post("/send", response_model=SlackSendResponse)
async def send_message(request: SlackSendRequest) -> SlackSendResponse:
    """Slackチャンネルにメッセージを投稿"""
    try:
        service = SlackService()
        result = service.send_message(request.channel_id, request.text)
        return SlackSendResponse(ok=result["ok"], error=None)
    except ValueError as e:
        logger.error(f"Slack configuration error: {e}")
        return SlackSendResponse(ok=False, error="SLACK_BOT_TOKEN is not configured")
    except Exception as e:
        error_msg = str(e)
        logger.error(f"Failed to send Slack message: {e}", exc_info=True)
        return SlackSendResponse(ok=False, error=error_msg)
