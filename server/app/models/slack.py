from typing import Optional
from pydantic import BaseModel


class SlackSendRequest(BaseModel):
    channel_id: str
    text: str


class SlackChannel(BaseModel):
    id: str
    name: str


class SlackChannelsResponse(BaseModel):
    channels: list[SlackChannel]
    success: bool


class SlackSendResponse(BaseModel):
    ok: bool
    error: Optional[str] = None
