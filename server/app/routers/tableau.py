from fastapi import APIRouter
from ..models.requests import TableauResourceRequest
from ..models.responses import TableauResourceListResponse
from ..services.tableau_rest_service import TableauRESTService
from ..config.settings import get_settings
from ..core.logging import get_api_logger

router = APIRouter(prefix="/api/tableau", tags=["tableau"])
logger = get_api_logger()


def _build_service(request: TableauResourceRequest) -> TableauRESTService:
    settings = get_settings()
    merged = settings.tableau.merge_with_request(
        server=request.tableau_server,
        site_name=request.tableau_site_name,
        auth=request.tableau_auth,
        pat_name=request.tableau_pat_name,
        pat_value=request.tableau_pat_value,
        jwt_sub_claim=request.tableau_jwt_sub_claim,
        connected_app_client_id=request.tableau_connected_app_client_id,
        connected_app_client_secret=request.tableau_connected_app_client_secret,
        connected_app_secret_value=request.tableau_connected_app_secret_value,
    )
    return TableauRESTService(merged, settings)


@router.post("/datasources", response_model=TableauResourceListResponse)
async def list_datasources(request: TableauResourceRequest) -> TableauResourceListResponse:
    """データソース一覧を取得"""
    service = _build_service(request)
    try:
        items = await service.get_datasources()
        return TableauResourceListResponse(items=items, success=True)
    except Exception as e:
        logger.error(f"Failed to fetch datasources: {e}", exc_info=True)
        return TableauResourceListResponse(items=[], success=False)
    finally:
        await service.sign_out()


@router.post("/views", response_model=TableauResourceListResponse)
async def list_views(request: TableauResourceRequest) -> TableauResourceListResponse:
    """View一覧を取得"""
    service = _build_service(request)
    try:
        items = await service.get_views()
        return TableauResourceListResponse(items=items, success=True)
    except Exception as e:
        logger.error(f"Failed to fetch views: {e}", exc_info=True)
        return TableauResourceListResponse(items=[], success=False)
    finally:
        await service.sign_out()
