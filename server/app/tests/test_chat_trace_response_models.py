from app.models.responses import ChatResponse


def test_chat_response_accepts_trace_payload():
    payload = {
        "message": "ok",
        "timestamp": "2026-02-14T00:00:00Z",
        "success": True,
        "trace": [
            {
                "sequence": 1,
                "tool_name": "query-datasource",
                "query_text": "SELECT * FROM sales",
                "table_preview": {
                    "columns": ["region", "sales"],
                    "rows": [["APAC", "120"]],
                },
                "total_rows": 10,
                "has_more": True,
                "status": "success",
            }
        ],
    }

    model = ChatResponse(**payload)

    assert model.trace[0].tool_name == "query-datasource"
    assert model.trace[0].table_preview.columns == ["region", "sales"]
