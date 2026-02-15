from __future__ import annotations

import json
from typing import Any


def _to_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def _normalize_status(value: Any, default: str = "confirmed") -> str:
    return value if value in {"confirmed", "hypothesis"} else default


def _normalize_row_refs(value: Any) -> list[int]:
    if not isinstance(value, list):
        return []
    refs: list[int] = []
    for item in value:
        if isinstance(item, bool):
            continue
        if isinstance(item, int):
            refs.append(item)
    return refs


def normalize_dual_lens_payload(payload: dict[str, Any]) -> dict[str, Any]:
    executive = payload.get("executive", {}) if isinstance(payload, dict) else {}
    analyst = payload.get("analyst", {}) if isinstance(payload, dict) else {}

    raw_tldr = executive.get("tldr", []) if isinstance(executive, dict) else []
    tldr = [_to_text(item) for item in raw_tldr if _to_text(item)][:3]

    raw_key_facts = executive.get("key_facts", []) if isinstance(executive, dict) else []
    key_facts: list[dict[str, str]] = []
    if isinstance(raw_key_facts, list):
        for item in raw_key_facts:
            if not isinstance(item, dict):
                continue
            text = _to_text(item.get("text"))
            if not text:
                continue
            key_facts.append(
                {
                    "text": text,
                    "status": _normalize_status(item.get("status")),
                }
            )
    key_facts = key_facts[:3]

    raw_actions = executive.get("recommended_actions", []) if isinstance(executive, dict) else []
    recommended_actions: list[dict[str, str]] = []
    if isinstance(raw_actions, list):
        for item in raw_actions:
            if not isinstance(item, dict):
                continue
            action = _to_text(item.get("action"))
            impact_reason = _to_text(item.get("impact_reason"))
            if not action or not impact_reason:
                continue
            recommended_actions.append(
                {
                    "action": action,
                    "impact_reason": impact_reason,
                }
            )
    recommended_actions = recommended_actions[:2]

    raw_claims = analyst.get("claims", []) if isinstance(analyst, dict) else []
    claims: list[dict[str, Any]] = []
    if isinstance(raw_claims, list):
        for claim in raw_claims:
            if not isinstance(claim, dict):
                continue
            text = _to_text(claim.get("text"))
            if not text:
                continue

            raw_evidence = claim.get("evidence", [])
            evidence: list[dict[str, Any]] = []
            if isinstance(raw_evidence, list):
                for item in raw_evidence:
                    if not isinstance(item, dict):
                        continue
                    sequence = item.get("trace_sequence")
                    if isinstance(sequence, bool) or not isinstance(sequence, int):
                        continue
                    evidence.append(
                        {
                            "trace_sequence": sequence,
                            "row_refs": _normalize_row_refs(item.get("row_refs")),
                            "query_snippet": _to_text(item.get("query_snippet")),
                        }
                    )

            status = _normalize_status(claim.get("status"))
            if status == "confirmed" and not evidence:
                status = "hypothesis"

            claims.append(
                {
                    "text": text,
                    "status": status,
                    "evidence": evidence,
                }
            )

    return {
        "executive": {
            "tldr": tldr,
            "key_facts": key_facts,
            "recommended_actions": recommended_actions,
        },
        "analyst": {
            "claims": claims,
        },
    }


def build_dual_lens_fallback(answer_text: str, trace_events: list[dict[str, Any]]) -> dict[str, Any]:
    lines = [line.strip() for line in answer_text.splitlines() if line.strip()]
    tldr = (lines[:3] or [answer_text.strip() or "分析結果を生成しました。"])[:3]

    fact_status = "confirmed" if trace_events else "hypothesis"
    key_facts = [{"text": item, "status": fact_status} for item in tldr[:3]]

    recommended_actions = [
        {"action": "影響の大きいセグメントへ優先投資する", "impact_reason": "短期で成果が出る可能性が高い"},
        {"action": "低パフォーマンス要因を追加分析する", "impact_reason": "改善余地を特定しやすい"},
    ]

    claims = [
        {
            "text": tldr[0],
            "status": fact_status,
            "evidence": [],
        }
    ]

    return {
        "executive": {
            "tldr": tldr,
            "key_facts": key_facts,
            "recommended_actions": recommended_actions,
        },
        "analyst": {
            "claims": claims,
        },
    }


def parse_dual_lens_json(text: str) -> dict[str, Any] | None:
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
        parsed = json.loads(raw)
    except (TypeError, ValueError):
        return None

    if not isinstance(parsed, dict):
        return None

    return parsed
