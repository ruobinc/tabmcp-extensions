from app.core.dual_lens_formatter import (
    build_dual_lens_fallback,
    normalize_dual_lens_payload,
    parse_dual_lens_json,
)


def test_normalize_dual_lens_payload_limits_counts():
    raw = {
        "executive": {
            "tldr": ["a", "b", "c", "d"],
            "key_facts": [{"text": "f1"}, {"text": "f2"}, {"text": "f3"}, {"text": "f4"}],
            "recommended_actions": [
                {"action": "x1", "impact_reason": "r1"},
                {"action": "x2", "impact_reason": "r2"},
                {"action": "x3", "impact_reason": "r3"},
            ],
        },
        "analyst": {"claims": []},
    }

    out = normalize_dual_lens_payload(raw)

    assert len(out["executive"]["tldr"]) == 3
    assert len(out["executive"]["key_facts"]) == 3
    assert len(out["executive"]["recommended_actions"]) == 2


def test_build_dual_lens_fallback_marks_hypothesis_when_no_evidence():
    out = build_dual_lens_fallback("売上は伸びた可能性があります", trace_events=[])

    assert out["executive"]["key_facts"][0]["status"] == "hypothesis"


def test_parse_dual_lens_json_returns_none_for_non_json():
    assert parse_dual_lens_json("not-json") is None


def test_parse_dual_lens_json_accepts_fenced_json():
    parsed = parse_dual_lens_json(
        """```json
{"executive":{"tldr":["a"],"key_facts":[],"recommended_actions":[{"action":"x","impact_reason":"r"},{"action":"y","impact_reason":"r2"}]},"analyst":{"claims":[]}}
```"""
    )

    assert parsed is not None
    assert parsed["executive"]["tldr"] == ["a"]
