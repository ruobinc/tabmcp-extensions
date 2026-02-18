from app.core.trace_formatter import build_trace_event


def test_build_trace_event_for_query_datasource_table_preview():
    raw_result = {
        "rows": [
            {"region": "APAC", "sales": 120},
            {"region": "EMEA", "sales": 90},
        ]
    }

    event = build_trace_event(
        sequence=1,
        tool_name="query-datasource",
        tool_args={"query": "SELECT region, sales FROM t"},
        tool_result=raw_result,
        status="success",
        preview_limit=1,
    )

    assert event["query_text"] == "SELECT region, sales FROM t"
    assert event["table_preview"]["columns"] == ["region", "sales"]
    assert event["table_preview"]["rows"] == [["APAC", "120"]]
    assert event["total_rows"] == 2
    assert event["has_more"] is True


def test_build_trace_event_for_list_tool_table_preview():
    raw_result = [
        {"id": "view-1", "name": "Revenue"},
        {"id": "view-2", "name": "Profit"},
    ]

    event = build_trace_event(
        sequence=2,
        tool_name="list-views",
        tool_args={"filter": "name:eq:Revenue"},
        tool_result=raw_result,
        status="success",
        preview_limit=5,
    )

    assert event["query_text"] == "filter=name:eq:Revenue"
    assert event["table_preview"]["columns"] == ["id", "name"]
    assert event["table_preview"]["rows"][0] == ["view-1", "Revenue"]
    assert event["total_rows"] == 2
    assert event["has_more"] is False


def test_build_trace_event_unknown_shape_falls_back_without_table():
    event = build_trace_event(
        sequence=3,
        tool_name="custom-tool",
        tool_args={"a": 1},
        tool_result="unstructured",
        status="success",
        preview_limit=5,
    )

    assert event["query_text"] == "a=1"
    assert event["table_preview"] is None
    assert event["total_rows"] == 0
    assert event["has_more"] is False


def test_build_trace_event_error_preserves_query_and_error_message():
    event = build_trace_event(
        sequence=4,
        tool_name="query-datasource",
        tool_args={"query": "SELECT 1"},
        tool_result=None,
        status="error",
        preview_limit=5,
        error_message="boom",
    )

    assert event["query_text"] == "SELECT 1"
    assert event["status"] == "error"
    assert event["error_message"] == "boom"


def test_build_trace_event_parses_json_string_from_tool_text_block():
    class TextBlock:
        def __init__(self, text):
            self.text = text

    raw_result = [TextBlock('[{"id":"view-1","name":"Revenue"}]')]

    event = build_trace_event(
        sequence=5,
        tool_name="list-views",
        tool_args={"filter": "name:eq:Revenue"},
        tool_result=raw_result,
        status="success",
        preview_limit=5,
    )

    assert event["table_preview"]["columns"] == ["id", "name"]
    assert event["table_preview"]["rows"] == [["view-1", "Revenue"]]


def test_build_trace_event_includes_timestamp_when_provided():
    event = build_trace_event(
        sequence=1,
        tool_name="list-views",
        tool_args={"filter": "name:eq:Sales"},
        tool_result=[],
        status="success",
        timestamp="2026-02-18T14:32:05.123456",
    )
    assert event["timestamp"] == "2026-02-18T14:32:05.123456"


def test_build_trace_event_timestamp_defaults_to_none():
    event = build_trace_event(
        sequence=1,
        tool_name="list-views",
        tool_args={},
        tool_result=[],
        status="success",
    )
    assert event["timestamp"] is None
