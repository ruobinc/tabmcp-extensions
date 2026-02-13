from typing import List
from pydantic import BaseModel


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


class ChatResponse(BaseModel):
    message: str
    timestamp: str
    success: bool


class JWTResponse(BaseModel):
    token: str
    success: bool


class ValidationResponse(BaseModel):
    valid: bool
    message: str