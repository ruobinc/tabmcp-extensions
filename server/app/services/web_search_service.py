"""Web検索サービス — Tavily APIラッパー"""
from typing import Optional
from tavily import TavilyClient

from ..core.logging import get_mcp_logger

WEB_SEARCH_TOOL_DEFINITION = {
    "name": "web_search",
    "description": "Web上の最新情報を検索する。ニュース、市場動向、技術情報など、リアルタイムの情報が必要な場合に使用。",
    "input_schema": {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "検索クエリ",
            }
        },
        "required": ["query"],
    },
}


class WebSearchService:
    def __init__(self, api_key: Optional[str] = None):
        self._api_key = api_key
        self._client: Optional[TavilyClient] = None
        self.logger = get_mcp_logger()

        if api_key:
            self._client = TavilyClient(api_key=api_key)

    @property
    def is_available(self) -> bool:
        return self._client is not None

    def search(self, query: str, max_results: int = 5) -> str:
        if not self._client:
            return "Web検索APIキーが設定されていません。TAVILY_API_KEYを設定してください。"

        try:
            self.logger.info("Web search executing", extra={"query": query})
            response = self._client.search(query=query, max_results=max_results)

            results = response.get("results", [])
            if not results:
                return f"「{query}」に関する検索結果は見つかりませんでした。"

            formatted = []
            for r in results:
                formatted.append(
                    f"**{r['title']}**\n"
                    f"URL: {r['url']}\n"
                    f"{r['content']}\n"
                )
            return "\n---\n".join(formatted)

        except Exception as e:
            self.logger.error("Web search failed", extra={"error": str(e)})
            return f"Web検索でエラーが発生しました: {str(e)}"
