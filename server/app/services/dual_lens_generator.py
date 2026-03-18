"""Dual-Lens generator — creates executive/analyst perspectives from chat responses."""
import json
from typing import Dict, Any, List, Optional

from ..config.prompts import DUAL_LENS_SYSTEM_PROMPT
from ..core.response_utils import extract_text_from_response
from ..core.dual_lens_formatter import (
    parse_dual_lens_json,
    normalize_dual_lens_payload,
    build_dual_lens_fallback,
)
from ..core.logging import get_mcp_logger


class DualLensGenerator:
    def __init__(self):
        self._payload: Optional[Dict[str, Any]] = None
        self.logger = get_mcp_logger()

    def reset(self):
        self._payload = None

    def generate(self, response_text: str, trace_events: List[Dict[str, Any]], bedrock_service=None):
        try:
            if not bedrock_service:
                self._payload = build_dual_lens_fallback(response_text, trace_events)
                return
            payload_text = json.dumps({"assistant_answer": response_text, "trace_events": trace_events}, ensure_ascii=False)
            response = bedrock_service.create_message(
                messages=[{"role": "user", "content": payload_text}],
                system=DUAL_LENS_SYSTEM_PROMPT,
            )
            model_text = extract_text_from_response(response.content)
            parsed = parse_dual_lens_json(model_text)
            if parsed is None:
                self._payload = build_dual_lens_fallback(response_text, trace_events)
                return
            self._payload = normalize_dual_lens_payload(parsed)
        except Exception as e:
            self.logger.warning("Dual lens generation failed, fallback applied", extra={"error": str(e)})
            self._payload = build_dual_lens_fallback(response_text, trace_events)

    def get_payload(self) -> Optional[Dict[str, Any]]:
        return self._payload
