from __future__ import annotations

from typing import Any, Tuple
import json


def build_trace_event(
    sequence: int,
    tool_name: str,
    tool_args: dict[str, Any] | None,
    tool_result: Any,
    status: str,
    preview_limit: int = 20,
    error_message: str | None = None,
    timestamp: str | None = None,
) -> dict[str, Any]:
    args = tool_args or {}
    query_text = _extract_query_text(tool_name, args)
    columns, rows = _extract_table(tool_result)

    total_rows = len(rows)
    preview_rows = rows[: max(preview_limit, 0)]
    table_preview = None

    if columns:
        table_preview = {
            "columns": columns,
            "rows": preview_rows,
        }

    return {
        "sequence": sequence,
        "tool_name": tool_name,
        "query_text": query_text,
        "table_preview": table_preview,
        "total_rows": total_rows,
        "has_more": total_rows > len(preview_rows),
        "status": status,
        "error_message": error_message,
        "timestamp": timestamp,
    }


def _extract_query_text(tool_name: str, args: dict[str, Any]) -> str:
    if tool_name == "query-datasource":
        for key in ("query", "sql", "statement"):
            value = args.get(key)
            if value:
                return str(value)

    if not args:
        return ""

    return ", ".join(f"{k}={_to_text(v)}" for k, v in args.items())


def _to_text(value: Any) -> str:
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def _extract_table(tool_result: Any) -> Tuple[list[str], list[list[str]]]:
    payload = _unwrap_payload(tool_result)
    return _extract_table_from_payload(payload)


def _extract_table_from_payload(payload: Any) -> Tuple[list[str], list[list[str]]]:
    if isinstance(payload, list):
        columns, rows = _table_from_sequence(payload)
        if columns:
            return columns, rows

        parsed = _parse_json_from_text_blocks(payload)
        if parsed is not None:
            return _extract_table_from_payload(parsed)

    if isinstance(payload, dict):
        if isinstance(payload.get("rows"), list):
            return _table_from_sequence(payload["rows"])

        if isinstance(payload.get("items"), list):
            return _table_from_sequence(payload["items"])

        # If dict values contain a list of records, use the first viable one.
        for value in payload.values():
            if isinstance(value, list):
                columns, rows = _table_from_sequence(value)
                if columns:
                    return columns, rows

        parsed = _parse_json_from_text_blocks(payload.get("content"))
        if parsed is not None:
            return _extract_table_from_payload(parsed)

    return [], []


def _unwrap_payload(tool_result: Any) -> Any:
    if hasattr(tool_result, "content"):
        return getattr(tool_result, "content")
    return tool_result


def _table_from_sequence(records: list[Any]) -> Tuple[list[str], list[list[str]]]:
    if not records:
        return [], []

    first = records[0]
    if isinstance(first, dict):
        columns = list(first.keys())
        rows: list[list[str]] = []
        for record in records:
            if not isinstance(record, dict):
                return [], []
            row = [_to_text(record.get(col, "")) for col in columns]
            rows.append(row)
        return columns, rows

    if isinstance(first, list):
        width = len(first)
        columns = [f"col{i + 1}" for i in range(width)]
        rows = [[_to_text(item) for item in row] for row in records if isinstance(row, list)]
        if len(rows) != len(records):
            return [], []
        return columns, rows

    return [], []


def _parse_json_from_text_blocks(payload: Any) -> Any:
    if not isinstance(payload, list):
        return None

    for item in payload:
        text_value = None
        if isinstance(item, dict) and isinstance(item.get("text"), str):
            text_value = item["text"]
        elif hasattr(item, "text") and isinstance(getattr(item, "text"), str):
            text_value = getattr(item, "text")

        if not text_value:
            continue

        parsed = _parse_json_text(text_value)
        if parsed is not None:
            return parsed

    return None


def _parse_json_text(text: str) -> Any:
    raw = text.strip()
    if raw.startswith("```"):
        lines = raw.splitlines()
        if lines:
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        raw = "\n".join(lines).strip()

    if not raw:
        return None

    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return None
