from pydantic import BaseModel, field_validator
from typing import List, Literal, Optional


class ChatMessage(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str


class TableauContext(BaseModel):
    dashboard_name: str
    worksheet_names: List[str] = []
    datasource_luids: List[str] = []  # 空=全対象
    view_ids: List[str] = []          # 空=全対象


class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    timestamp: str
    # Bedrock設定（必須フィールド）
    aws_region: str
    aws_bearer_token: str
    bedrock_model_id: str
    max_tokens: int
    response_mode: Literal["standard", "executive", "analyst"] = "standard"
    # Tableau設定（オプション、フロントエンドから送信）
    tableau_server: Optional[str] = None
    tableau_site_name: Optional[str] = None
    tableau_auth: Optional[str] = None
    tableau_jwt_sub_claim: Optional[str] = None
    tableau_connected_app_client_id: Optional[str] = None
    tableau_connected_app_client_secret: Optional[str] = None
    tableau_connected_app_secret_value: Optional[str] = None
    tableau_pat_name: Optional[str] = None
    tableau_pat_value: Optional[str] = None
    # Tableauダッシュボードコンテキスト
    tableau_context: Optional[TableauContext] = None

    @field_validator('max_tokens')
    @classmethod
    def validate_max_tokens(cls, v):
        if v < 100 or v > 200000:
            raise ValueError('max_tokens must be between 100 and 200000')
        return v


class CreateReportRequest(BaseModel):
    content: str  # Bot message content to visualize
    timestamp: str
    # Bedrock設定（必須フィールド）
    aws_region: str
    aws_bearer_token: str
    bedrock_model_id: str
    max_tokens: int

    @field_validator('max_tokens')
    @classmethod
    def validate_max_tokens(cls, v):
        if v < 100 or v > 200000:
            raise ValueError('max_tokens must be between 100 and 200000')
        return v


class JWTRequest(BaseModel):
    username: str
    # Connected App設定（オプション、フロントエンドから送信）
    tableau_connected_app_client_id: Optional[str] = None
    tableau_connected_app_client_secret: Optional[str] = None
    tableau_connected_app_secret_value: Optional[str] = None


class TableauResourceRequest(BaseModel):
    """データソース/View一覧取得用リクエスト"""
    tableau_server: str
    tableau_site_name: str
    tableau_auth: str  # "pat" or "direct-trust"
    # PAT
    tableau_pat_name: Optional[str] = None
    tableau_pat_value: Optional[str] = None
    # JWT (Direct Trust)
    tableau_jwt_sub_claim: Optional[str] = None
    tableau_connected_app_client_id: Optional[str] = None
    tableau_connected_app_client_secret: Optional[str] = None
    tableau_connected_app_secret_value: Optional[str] = None


class BedrockSettingsRequest(BaseModel):
    aws_region: str
    aws_bearer_token: str
    bedrock_model_id: str
    max_tokens: int

    @field_validator('max_tokens')
    @classmethod
    def validate_max_tokens(cls, v):
        if v < 100 or v > 200000:
            raise ValueError('max_tokens must be between 100 and 200000')
        return v
