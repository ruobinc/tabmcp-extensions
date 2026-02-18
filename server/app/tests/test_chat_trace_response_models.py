from app.models.responses import ChatResponse, TraceEvent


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


def test_chat_response_accepts_dual_lens_payload():
    payload = {
        "message": "analysis result",
        "timestamp": "2026-02-15T00:00:00Z",
        "success": True,
        "trace": [],
        "dual_lens": {
            "executive": {
                "tldr": ["売上は増加", "西日本が牽引", "在庫回転は低下"],
                "key_facts": [
                    {"text": "Q4売上は前年比+12%", "status": "confirmed"},
                    {"text": "広告効率は改善傾向", "status": "hypothesis"},
                    {"text": "返品率は横ばい", "status": "confirmed"},
                ],
                "recommended_actions": [
                    {"action": "西日本向け施策を増強", "impact_reason": "売上寄与が最大"},
                    {"action": "返品要因の深掘り調査", "impact_reason": "粗利改善余地あり"},
                ],
            },
            "analyst": {
                "claims": [
                    {
                        "text": "西日本が売上増加を牽引",
                        "status": "confirmed",
                        "evidence": [
                            {"trace_sequence": 2, "row_refs": [1, 2], "query_snippet": "SELECT region, sales ..."}
                        ],
                    }
                ]
            },
        },
    }

    model = ChatResponse(**payload)

    assert model.dual_lens is not None
    assert model.dual_lens.executive.tldr[0] == "売上は増加"
    assert model.dual_lens.analyst.claims[0].evidence[0].trace_sequence == 2


def test_trace_event_accepts_timestamp():
    event = TraceEvent(
        sequence=1,
        tool_name="list-views",
        query_text="filter=name:eq:Sales",
        status="success",
        timestamp="2026-02-18T14:32:05.123456",
    )
    assert event.timestamp == "2026-02-18T14:32:05.123456"


def test_trace_event_timestamp_defaults_to_none():
    event = TraceEvent(
        sequence=1,
        tool_name="list-views",
        query_text="",
        status="success",
    )
    assert event.timestamp is None
