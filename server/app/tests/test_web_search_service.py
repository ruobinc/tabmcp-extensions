"""WebSearchService tests."""
import pytest
from unittest.mock import patch, MagicMock

from app.services.web_search_service import WebSearchService, WEB_SEARCH_TOOL_DEFINITION


class TestWebSearchToolDefinition:
    def test_tool_definition_has_required_fields(self):
        assert WEB_SEARCH_TOOL_DEFINITION["name"] == "web_search"
        assert "description" in WEB_SEARCH_TOOL_DEFINITION
        assert "input_schema" in WEB_SEARCH_TOOL_DEFINITION
        schema = WEB_SEARCH_TOOL_DEFINITION["input_schema"]
        assert "query" in schema["properties"]
        assert "query" in schema["required"]


class TestWebSearchService:
    def test_init_with_api_key(self):
        service = WebSearchService(api_key="tvly-test")
        assert service.is_available is True

    def test_init_without_api_key(self):
        service = WebSearchService(api_key=None)
        assert service.is_available is False

    @patch("app.services.web_search_service.TavilyClient")
    def test_search_returns_formatted_results(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.search.return_value = {
            "results": [
                {
                    "title": "Test Title",
                    "url": "https://example.com",
                    "content": "Test content",
                    "score": 0.95,
                },
            ],
        }
        mock_client_cls.return_value = mock_client

        service = WebSearchService(api_key="tvly-test")
        result = service.search("test query")

        mock_client.search.assert_called_once_with(
            query="test query",
            max_results=5,
        )
        assert "Test Title" in result
        assert "https://example.com" in result
        assert "Test content" in result

    @patch("app.services.web_search_service.TavilyClient")
    def test_search_error_returns_error_message(self, mock_client_cls):
        mock_client = MagicMock()
        mock_client.search.side_effect = Exception("API error")
        mock_client_cls.return_value = mock_client

        service = WebSearchService(api_key="tvly-test")
        result = service.search("test query")

        assert "エラー" in result

    def test_search_without_api_key_returns_error(self):
        service = WebSearchService(api_key=None)
        result = service.search("test query")
        assert "設定されていません" in result
