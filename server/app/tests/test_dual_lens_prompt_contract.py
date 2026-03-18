from app.config.prompts import DUAL_LENS_SYSTEM_PROMPT


def test_dual_lens_prompt_requires_json_only_and_two_lenses():
    assert "JSON" in DUAL_LENS_SYSTEM_PROMPT
    assert "executive" in DUAL_LENS_SYSTEM_PROMPT
    assert "analyst" in DUAL_LENS_SYSTEM_PROMPT
    assert "recommended_actions" in DUAL_LENS_SYSTEM_PROMPT
