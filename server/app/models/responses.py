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
    timestamp: Optional[str] = None


class DualLensFact(BaseModel):
    text: str
    status: Literal["confirmed", "hypothesis"] = "confirmed"


class DualLensAction(BaseModel):
    action: str
    impact_reason: str


class DualLensEvidence(BaseModel):
    trace_sequence: int
    row_refs: List[int] = Field(default_factory=list)
    query_snippet: str = ""


class DualLensClaim(BaseModel):
    text: str
    status: Literal["confirmed", "hypothesis"] = "confirmed"
    evidence: List[DualLensEvidence] = Field(default_factory=list)


class DualLensExecutive(BaseModel):
    tldr: List[str] = Field(default_factory=list)
    key_facts: List[DualLensFact] = Field(default_factory=list)
    recommended_actions: List[DualLensAction] = Field(default_factory=list)


class DualLensAnalyst(BaseModel):
    claims: List[DualLensClaim] = Field(default_factory=list)


class DualLensPayload(BaseModel):
    executive: DualLensExecutive
    analyst: DualLensAnalyst


class ChatResponse(BaseModel):
    message: str
    timestamp: str
    success: bool
    trace: List[TraceEvent] = Field(default_factory=list)
    dual_lens: Optional[DualLensPayload] = None


class JWTResponse(BaseModel):
    token: str
    success: bool


class ValidationResponse(BaseModel):
    valid: bool
    message: str
