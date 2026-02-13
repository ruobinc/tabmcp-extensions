"""Tableau REST APIクライアント — データソース/View一覧取得"""

import httpx
from typing import Optional
from ..config.settings import TableauSettings, Settings
from ..services.auth_service import AuthService
from ..core.logging import get_api_logger

logger = get_api_logger()

API_VERSION = "3.24"


class TableauRESTService:
    """Tableau REST API経由でデータソース・View一覧を取得"""

    def __init__(self, tableau_settings: TableauSettings, app_settings: Settings):
        self._tableau = tableau_settings
        self._app_settings = app_settings
        self._token: Optional[str] = None
        self._site_id: Optional[str] = None

    async def _sign_in(self) -> None:
        """REST APIにサインインしてトークンとsite_idを取得"""
        base_url = self._tableau.server.rstrip("/")
        url = f"{base_url}/api/{API_VERSION}/auth/signin"

        if self._tableau.auth == "pat":
            body = {
                "credentials": {
                    "personalAccessTokenName": self._tableau.pat_name,
                    "personalAccessTokenSecret": self._tableau.pat_value,
                    "site": {"contentUrl": self._tableau.site_name or ""},
                }
            }
        else:
            # JWT (Direct Trust)
            auth_service = AuthService(self._app_settings)
            jwt_token = auth_service.generate_jwt_token(
                username=self._tableau.jwt_sub_claim or "",
                token_expiry_minutes=5,
                tableau_override=self._tableau,
            )
            body = {
                "credentials": {
                    "jwt": jwt_token,
                    "site": {"contentUrl": self._tableau.site_name or ""},
                }
            }

        async with httpx.AsyncClient() as client:
            resp = await client.post(
                url,
                json=body,
                headers={"Content-Type": "application/json", "Accept": "application/json"},
            )
            resp.raise_for_status()
            data = resp.json()

        creds = data["credentials"]
        self._token = creds["token"]
        self._site_id = creds["site"]["id"]

    def _auth_headers(self) -> dict:
        return {
            "X-Tableau-Auth": self._token,
            "Accept": "application/json",
        }

    async def get_datasources(self) -> list[dict]:
        """サイト内の全データソース一覧を取得"""
        if not self._token:
            await self._sign_in()

        base_url = self._tableau.server.rstrip("/")
        url = f"{base_url}/api/{API_VERSION}/sites/{self._site_id}/datasources"

        async with httpx.AsyncClient() as client:
            resp = await client.get(url, headers=self._auth_headers())
            resp.raise_for_status()
            data = resp.json()

        datasources = data.get("datasources", {}).get("datasource", [])
        return [
            {"id": ds["id"], "name": ds["name"]}
            for ds in datasources
        ]

    async def get_views(self) -> list[dict]:
        """サイト内の全View一覧を取得"""
        if not self._token:
            await self._sign_in()

        base_url = self._tableau.server.rstrip("/")
        url = f"{base_url}/api/{API_VERSION}/sites/{self._site_id}/views"

        async with httpx.AsyncClient() as client:
            resp = await client.get(url, headers=self._auth_headers())
            resp.raise_for_status()
            data = resp.json()

        views = data.get("views", {}).get("view", [])
        return [
            {"id": v["id"], "name": v["name"]}
            for v in views
        ]

    async def sign_out(self) -> None:
        """REST APIからサインアウト"""
        if not self._token:
            return
        base_url = self._tableau.server.rstrip("/")
        url = f"{base_url}/api/{API_VERSION}/auth/signout"
        try:
            async with httpx.AsyncClient() as client:
                await client.post(url, headers=self._auth_headers())
        except Exception as e:
            logger.warning(f"Sign-out failed: {e}")
        finally:
            self._token = None
            self._site_id = None
