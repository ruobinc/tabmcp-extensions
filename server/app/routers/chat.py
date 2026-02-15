import time
import uuid
from fastapi import APIRouter
from ..models.requests import ChatRequest
from ..models.responses import ChatResponse
from ..services.bedrock_service import BedrockService
from ..services.mcp_service import MCPService
from ..config.settings import get_settings
from ..core.response_utils import create_error_message
from ..core.logging import get_api_logger

router = APIRouter(prefix="/api", tags=["chat"])
logger = get_api_logger()


@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest) -> ChatResponse:
    """チャット処理"""
    start_time = time.time()
    request_id = str(uuid.uuid4())
    message_count = len(request.messages)

    logger.info(
        "Chat request received",
        extra={
            "request_id": request_id,
            "message_count": message_count,
            "timestamp": request.timestamp,
            "aws_region": request.aws_region,
            "bedrock_model_id": request.bedrock_model_id,
            "max_tokens": request.max_tokens,
            "response_mode": request.response_mode,
            "tableau_context": request.tableau_context.model_dump() if request.tableau_context else None
        }
    )

    # Tableau設定をマージ（フロントエンド値優先、未設定なら.envフォールバック）
    settings = get_settings()
    merged_tableau = settings.tableau.merge_with_request(
        server=request.tableau_server,
        site_name=request.tableau_site_name,
        auth=request.tableau_auth,
        jwt_sub_claim=request.tableau_jwt_sub_claim,
        connected_app_client_id=request.tableau_connected_app_client_id,
        connected_app_client_secret=request.tableau_connected_app_client_secret,
        connected_app_secret_value=request.tableau_connected_app_secret_value,
        pat_name=request.tableau_pat_name,
        pat_value=request.tableau_pat_value,
    )

    # MCPServiceをインスタンス化（マージ済みTableau設定を渡す）
    mcp_service = MCPService(settings, tableau_override=merged_tableau)

    try:
        # リクエストからBedrock設定を取得してBedrockServiceをインスタンス化
        bedrock_service = BedrockService(
            aws_region=request.aws_region,
            aws_bearer_token=request.aws_bearer_token,
            bedrock_model_id=request.bedrock_model_id,
            max_tokens=request.max_tokens
        )

        # BedrockServiceを設定
        mcp_service.set_bedrock_service(bedrock_service)

        # MCPサーバーに接続を試行
        await mcp_service.connect()

        # messagesリストをBedrockのフォーマットに変換
        bedrock_messages = [
            {"role": msg.role, "content": msg.content}
            for msg in request.messages
        ]

        # Tableauコンテキストを辞書に変換
        tableau_context = None
        if request.tableau_context:
            tableau_context = {
                "dashboard_name": request.tableau_context.dashboard_name,
                "worksheet_names": request.tableau_context.worksheet_names,
                "datasource_luids": request.tableau_context.datasource_luids,
                "view_ids": request.tableau_context.view_ids,
            }

        # mcp_serviceで全ての処理を実行
        dual_lens_enabled = request.response_mode in {"executive", "analyst"}
        response_text = await mcp_service.process_chat_with_history(
            bedrock_messages,
            tableau_context=tableau_context,
            dual_lens_enabled=dual_lens_enabled,
        )
        trace_events = mcp_service.get_trace_events()
        dual_lens_payload = mcp_service.get_dual_lens_payload()
        duration = time.time() - start_time

        logger.info(
            "Chat request completed successfully",
            extra={
                "request_id": request_id,
                "duration": duration,
                "response_length": len(response_text)
            }
        )

        return ChatResponse(
            message=response_text,
            timestamp=request.timestamp,
            success=True,
            trace=trace_events,
            dual_lens=dual_lens_payload,
        )

    except Exception as e:
        duration = time.time() - start_time
        error_message = f"{type(e).__name__}: {str(e)}"
        logger.error(
            "Chat request failed",
            extra={
                "request_id": request_id,
                "error": error_message,
                "error_type": type(e).__name__,
                "duration": duration
            },
            exc_info=True
        )
        return ChatResponse(
            message=f"エラーが発生しました: {error_message}",
            timestamp=request.timestamp,
            success=False,
            trace=[],
            dual_lens=None,
        )
    finally:
        # MCPセッションを必ずクリーンアップ
        await mcp_service.cleanup()
