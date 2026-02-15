from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class TableauResourceItem(BaseModel):
    id: str
    name: str


class TableauResourceListResponse(BaseModel):
    items: List[TableauResourceItem]
    success: bool


class CreateReportResponse(BaseModel):
    code: str
    timestamp: str
    success: bool


class TraceTablePreview(BaseModel):
    columns: List[str]
    rows: List[List[str]]


class TraceEvent(BaseModel):
    sequence: int
    tool_name: str
    query_text: str
    table_preview: Optional[TraceTablePreview] = None
    total_rows: int = 0
    has_more: bool = False
    status: Literal["success", "error"]
    error_message: Optional[str] = None


class ChatResponse(BaseModel):
    message: str
    timestamp: str
    success: bool
    trace: List[TraceEvent] = Field(default_factory=list)


class JWTResponse(BaseModel):
    token: str
    success: bool


class ValidationResponse(BaseModel):
    valid: bool
    message: str
