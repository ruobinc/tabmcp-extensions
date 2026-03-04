from unittest.mock import patch

from app.config.settings import Settings
from app.services.mcp_service import MCPService, _detect_tool_error, _extract_first_text


def _make_settings() -> Settings:
    with patch.dict("os.environ", {}, clear=False):
        return Settings()


def test_record_trace_event_success_builds_table_preview():
    service = MCPService(_make_settings())

    service.record_trace_event(
        tool_name="query-datasource",
        tool_args={"query": "SELECT a FROM t"},
        tool_result={"rows": [{"a": 1}, {"a": 2}]},
        status="success",
    )

    events = service.get_trace_events()

    assert len(events) == 1
    assert events[0]["sequence"] == 1
    assert events[0]["tool_name"] == "query-datasource"
    assert events[0]["query_text"] == "SELECT a FROM t"
    assert events[0]["table_preview"]["columns"] == ["a"]
    assert events[0]["table_preview"]["rows"] == [["1"], ["2"]]


def test_record_trace_event_error_keeps_message_and_increments_sequence():
    service = MCPService(_make_settings())

    service.record_trace_event(
        tool_name="list-views",
        tool_args={"filter": "name:eq:Revenue"},
        tool_result=None,
        status="error",
        error_message="tool failed",
    )
    service.record_trace_event(
        tool_name="list-views",
        tool_args={"filter": "name:eq:Profit"},
        tool_result=[],
        status="success",
    )

    events = service.get_trace_events()

    assert len(events) == 2
    assert events[0]["status"] == "error"
    assert events[0]["error_message"] == "tool failed"
    assert events[1]["sequence"] == 2


def test_reset_trace_events_clears_dual_lens_payload():
    service = MCPService(_make_settings())
    service._dual_lens_payload = {"executive": {}, "analyst": {}}
    service._trace._events = [{"tool_name": "dummy"}]
    service._trace._sequence = 5

    service.reset_trace_events()

    assert service.get_trace_events() == []
    assert service.get_dual_lens_payload() is None
    assert service._trace._sequence == 0


def test_trace_recorder_includes_timestamp():
    from app.services.trace_recorder import TraceRecorder
    recorder = TraceRecorder(preview_limit=5)
    recorder.record(
        tool_name="list-views",
        tool_args={"filter": "name:eq:Sales"},
        tool_result=[],
        status="success",
    )
    events = recorder.get_events()
    assert len(events) == 1
    assert events[0]["timestamp"] is not None
    assert "T" in events[0]["timestamp"]


# --- _detect_tool_error / _extract_first_text tests ---


class _FakeTextContent:
    def __init__(self, text):
        self.text = text


def test_detect_tool_error_returns_message_for_error_response():
    result = [_FakeTextContent('{"errorType":"validation","message":"Field not found"}')]
    assert _detect_tool_error(result) == "Field not found"


def test_detect_tool_error_returns_none_for_normal_data():
    result = [_FakeTextContent('{"data":[{"年":2024,"MRR":100}]}')]
    assert _detect_tool_error(result) is None


def test_detect_tool_error_returns_none_for_non_json():
    result = [_FakeTextContent("plain text result")]
    assert _detect_tool_error(result) is None


def test_detect_tool_error_returns_error_type_when_message_missing():
    result = [_FakeTextContent('{"errorType":"timeout"}')]
    assert _detect_tool_error(result) == "timeout"


def test_detect_tool_error_handles_string_input():
    assert _detect_tool_error('{"errorType":"auth","message":"Unauthorized"}') == "Unauthorized"


def test_detect_tool_error_returns_none_for_none():
    assert _detect_tool_error(None) is None


def test_extract_first_text_from_text_content_list():
    result = [_FakeTextContent("hello")]
    assert _extract_first_text(result) == "hello"


def test_extract_first_text_from_dict_list():
    result = [{"text": "hello"}]
    assert _extract_first_text(result) == "hello"


def test_extract_first_text_from_string():
    assert _extract_first_text("hello") == "hello"
