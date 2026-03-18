"""Trace event recorder — records MCP tool execution for analysis transparency."""
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional

from ..core.trace_formatter import build_trace_event


class TraceRecorder:
    def __init__(self, preview_limit: int = 20):
        self._events: List[Dict[str, Any]] = []
        self._sequence: int = 0
        self._preview_limit: int = preview_limit

    def reset(self):
        """Clear all trace events."""
        self._events = []
        self._sequence = 0

    def record(
        self,
        tool_name: str,
        tool_args: Dict[str, Any],
        tool_result: Any,
        status: str,
        error_message: Optional[str] = None,
    ):
        """Record a display-friendly trace event."""
        self._sequence += 1
        event = build_trace_event(
            sequence=self._sequence,
            tool_name=tool_name,
            tool_args=tool_args,
            tool_result=tool_result,
            status=status,
            preview_limit=self._preview_limit,
            error_message=error_message,
            timestamp=datetime.now(timezone(timedelta(hours=9))).isoformat(),
        )
        self._events.append(event)

    def get_events(self) -> List[Dict[str, Any]]:
        """Get collected trace events."""
        return list(self._events)
