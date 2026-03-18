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


class SlackCanvasRequest(BaseModel):
    title: str
    markdown_content: str
    channel_id: str


class SlackCanvasResponse(BaseModel):
    success: bool
    canvas_id: str | None = None
    permalink: str | None = None
    error: str | None = None
