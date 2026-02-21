"""MCPService web_search integration tests."""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from app.services.mcp_service import MCPService
from app.config.settings import Settings
from app.services.web_search_service import WEB_SEARCH_TOOL_DEFINITION


@pytest.fixture
def settings():
    with patch.dict("os.environ", {
        "TAVILY_API_KEY": "tvly-test",
    }, clear=False):
        from app.config.settings import Settings
        return Settings()


@pytest.fixture
def mcp_service(settings):
    return MCPService(settings)


class TestWebSearchToolInjection:
    def test_web_search_service_available_when_configured(self, mcp_service):
        assert mcp_service._web_search.is_available is True

    def test_web_search_service_unavailable_when_not_configured(self):
        with patch.dict("os.environ", {}, clear=False):
            import os
            original = os.environ.pop("TAVILY_API_KEY", None)
            try:
                settings = Settings()
                service = MCPService(settings)
                assert service._web_search.is_available is False
            finally:
                if original:
                    os.environ["TAVILY_API_KEY"] = original


class TestMergeTools:
    def test_includes_web_search_when_available(self, mcp_service):
        mcp_tools = [
            {"name": "list-views", "description": "List views", "input_schema": {}},
        ]
        result = mcp_service._merge_tools(mcp_tools)
        tool_names = [t["name"] for t in result]
        assert "web_search" in tool_names
        assert "list-views" in tool_names
        assert len(result) == 2

    def test_excludes_web_search_when_unavailable(self):
        with patch.dict("os.environ", {}, clear=False):
            import os
            original = os.environ.pop("TAVILY_API_KEY", None)
            try:
                settings = Settings()
                service = MCPService(settings)
                result = service._merge_tools([{"name": "list-views", "description": "d", "input_schema": {}}])
                tool_names = [t["name"] for t in result]
                assert "web_search" not in tool_names
            finally:
                if original:
                    os.environ["TAVILY_API_KEY"] = original

    def test_web_search_only_when_no_mcp_tools(self, mcp_service):
        result = mcp_service._merge_tools([])
        assert len(result) == 1
        assert result[0]["name"] == "web_search"
