import time
import uuid
from typing import Awaitable, Callable
from fastapi import APIRouter
from ..models.requests import CreateReportRequest
from ..models.responses import CreateReportResponse
from ..services.bedrock_service import BedrockService
from ..services.dashboard_service import DashboardService
from ..core.response_utils import create_error_message
from ..core.logging import get_api_logger

router = APIRouter(prefix="/api", tags=["dashboard"])
logger = get_api_logger()


def _make_dashboard_service(request: CreateReportRequest) -> DashboardService:
    bedrock_service = BedrockService(
        aws_region=request.aws_region,
        aws_bearer_token=request.aws_bearer_token,
        bedrock_model_id=request.bedrock_model_id,
        max_tokens=request.max_tokens,
    )
    return DashboardService(bedrock_service)


async def _create_html_content(
    request: CreateReportRequest,
    operation: str,
    generator: Callable[[str], Awaitable[str]],
) -> CreateReportResponse:
    start_time = time.time()
    request_id = str(uuid.uuid4())

    logger.info(
        f"{operation} creation request received",
        extra={
            "request_id": request_id,
            "content_length": len(request.content),
            "timestamp": request.timestamp,
        },
    )

    try:
        response_text = await generator(request.content)
        duration = time.time() - start_time
        logger.info(
            f"{operation} creation completed successfully",
            extra={"request_id": request_id, "duration": duration, "response_length": len(response_text)},
        )
        return CreateReportResponse(code=response_text, timestamp=request.timestamp, success=True)
    except Exception as e:
        duration = time.time() - start_time
        logger.error(
            f"{operation} creation failed",
            extra={"request_id": request_id, "error": str(e), "duration": duration},
        )
        return CreateReportResponse(
            code=f"// {create_error_message(f'{operation}作成')}",
            timestamp=request.timestamp,
            success=False,
        )


@router.post("/create_report", response_model=CreateReportResponse)
async def create_report(request: CreateReportRequest) -> CreateReportResponse:
    service = _make_dashboard_service(request)
    return await _create_html_content(request, "Report", service.generate_dashboard_code)


@router.post("/create_chart", response_model=CreateReportResponse)
async def create_chart(request: CreateReportRequest) -> CreateReportResponse:
    service = _make_dashboard_service(request)
    return await _create_html_content(request, "Chart", service.generate_chart_code)
