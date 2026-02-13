"""Tableau REST APIサービスとフィルタープロンプトのテスト"""

import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from app.services.tableau_rest_service import TableauRESTService
from app.config.settings import TableauSettings


def _make_tableau_settings(**overrides) -> TableauSettings:
    defaults = {
        "server": "https://test.tableau.com",
        "site_name": "test-site",
        "auth": "pat",
        "pat_name": "test-pat",
        "pat_value": "test-secret",
    }
    defaults.update(overrides)
    return TableauSettings(**defaults)


def _make_app_settings():
    with patch.dict("os.environ", {}, clear=False):
        from app.config.settings import Settings
        return Settings()


def _mock_http_response(json_data):
    mock_resp = MagicMock()
    mock_resp.json.return_value = json_data
    mock_resp.raise_for_status = MagicMock()
    return mock_resp


def _mock_async_client(method, response):
    mock_client = AsyncMock()
    setattr(mock_client, method, AsyncMock(return_value=response))
    mock_client.__aenter__ = AsyncMock(return_value=mock_client)
    mock_client.__aexit__ = AsyncMock(return_value=False)
    return mock_client


class TestSignIn:
    @pytest.mark.asyncio
    async def test_sign_in_pat(self):
        """PAT認証でサインインできること"""
        ts = _make_tableau_settings()
        service = TableauRESTService(ts, _make_app_settings())

        resp = _mock_http_response({
            "credentials": {
                "token": "tok-123",
                "site": {"id": "site-abc"},
            }
        })

        with patch("httpx.AsyncClient", return_value=_mock_async_client("post", resp)):
            await service._sign_in()

        assert service._token == "tok-123"
        assert service._site_id == "site-abc"

    @pytest.mark.asyncio
    async def test_sign_in_jwt(self):
        """JWT認証でサインインできること"""
        ts = _make_tableau_settings(
            auth="direct-trust",
            jwt_sub_claim="user@example.com",
            connected_app_client_id="client-id",
            connected_app_client_secret="secret-id",
            connected_app_secret_value="secret-value",
        )
        service = TableauRESTService(ts, _make_app_settings())

        resp = _mock_http_response({
            "credentials": {
                "token": "jwt-tok",
                "site": {"id": "site-jwt"},
            }
        })

        with patch("httpx.AsyncClient", return_value=_mock_async_client("post", resp)):
            await service._sign_in()

        assert service._token == "jwt-tok"
        assert service._site_id == "site-jwt"


class TestGetDatasources:
    @pytest.mark.asyncio
    async def test_returns_id_name_list(self):
        """データソース一覧を[{id, name}]で取得できること"""
        ts = _make_tableau_settings()
        service = TableauRESTService(ts, _make_app_settings())
        service._token = "tok"
        service._site_id = "site"

        resp = _mock_http_response({
            "datasources": {
                "datasource": [
                    {"id": "ds-1", "name": "Sales", "type": "postgres"},
                    {"id": "ds-2", "name": "HR", "type": "csv"},
                ]
            }
        })

        with patch("httpx.AsyncClient", return_value=_mock_async_client("get", resp)):
            result = await service.get_datasources()

        assert result == [
            {"id": "ds-1", "name": "Sales"},
            {"id": "ds-2", "name": "HR"},
        ]

    @pytest.mark.asyncio
    async def test_empty_datasources(self):
        """データソースが0件の場合、空リストを返すこと"""
        ts = _make_tableau_settings()
        service = TableauRESTService(ts, _make_app_settings())
        service._token = "tok"
        service._site_id = "site"

        resp = _mock_http_response({"datasources": {"datasource": []}})

        with patch("httpx.AsyncClient", return_value=_mock_async_client("get", resp)):
            result = await service.get_datasources()

        assert result == []


class TestGetViews:
    @pytest.mark.asyncio
    async def test_returns_id_name_list(self):
        """View一覧を[{id, name}]で取得できること"""
        ts = _make_tableau_settings()
        service = TableauRESTService(ts, _make_app_settings())
        service._token = "tok"
        service._site_id = "site"

        resp = _mock_http_response({
            "views": {
                "view": [
                    {"id": "v-1", "name": "Dashboard A"},
                ]
            }
        })

        with patch("httpx.AsyncClient", return_value=_mock_async_client("get", resp)):
            result = await service.get_views()

        assert result == [{"id": "v-1", "name": "Dashboard A"}]


class TestBuildTableauContextPrompt:
    def test_without_filters(self):
        """フィルターなしの場合、絞り込み指定が含まれないこと"""
        from app.config.prompts import build_tableau_context_prompt

        prompt = build_tableau_context_prompt(
            dashboard_name="Sales",
            worksheet_names=["Sheet1"],
        )
        assert "Sales" in prompt
        assert "Sheet1" in prompt
        assert "データソースの絞り込み" not in prompt
        assert "ビューの絞り込み" not in prompt

    def test_with_datasource_filter(self):
        """DSフィルター指定時、プロンプトに制約が含まれること"""
        from app.config.prompts import build_tableau_context_prompt

        prompt = build_tableau_context_prompt(
            dashboard_name="Sales",
            worksheet_names=["Sheet1"],
            datasource_luids=["ds-1", "ds-2"],
        )
        assert "データソースの絞り込み指定" in prompt
        assert "ds-1" in prompt
        assert "ds-2" in prompt

    def test_with_view_filter(self):
        """Viewフィルター指定時、プロンプトに制約が含まれること"""
        from app.config.prompts import build_tableau_context_prompt

        prompt = build_tableau_context_prompt(
            dashboard_name="Sales",
            worksheet_names=["Sheet1"],
            view_ids=["view-1"],
        )
        assert "ビューの絞り込み指定" in prompt
        assert "view-1" in prompt

    def test_empty_filters_no_constraint(self):
        """空のフィルターリストは制約を追加しないこと"""
        from app.config.prompts import build_tableau_context_prompt

        prompt = build_tableau_context_prompt(
            dashboard_name="Sales",
            worksheet_names=["Sheet1"],
            datasource_luids=[],
            view_ids=[],
        )
        assert "データソースの絞り込み" not in prompt
        assert "ビューの絞り込み" not in prompt

    def test_with_both_filters(self):
        """DS・View両方のフィルター指定時、両方の制約が含まれること"""
        from app.config.prompts import build_tableau_context_prompt

        prompt = build_tableau_context_prompt(
            dashboard_name="Sales",
            worksheet_names=["Sheet1"],
            datasource_luids=["ds-1"],
            view_ids=["view-1"],
        )
        assert "データソースの絞り込み指定" in prompt
        assert "ビューの絞り込み指定" in prompt
