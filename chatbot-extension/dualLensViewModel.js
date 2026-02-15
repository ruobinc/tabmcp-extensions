function toText(value) {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function toStatus(value, hasEvidence = false) {
  if (value === "confirmed" || value === "hypothesis") return value;
  return hasEvidence ? "confirmed" : "hypothesis";
}

function normalizeEvidence(evidence) {
  if (!Array.isArray(evidence)) return [];

  return evidence
    .filter((item) => item && typeof item === "object" && Number.isInteger(item.trace_sequence))
    .map((item) => ({
      traceSequence: item.trace_sequence,
      rowRefs: Array.isArray(item.row_refs) ? item.row_refs.filter(Number.isInteger) : [],
      querySnippet: typeof item.query_snippet === "string" ? item.query_snippet : "",
    }));
}

export function buildDualLensViewModel(dualLens) {
  const executive = dualLens && typeof dualLens === "object" ? dualLens.executive || {} : {};
  const analyst = dualLens && typeof dualLens === "object" ? dualLens.analyst || {} : {};

  const tldr = Array.isArray(executive.tldr)
    ? executive.tldr.map(toText).filter(Boolean).slice(0, 3)
    : [];

  const keyFacts = Array.isArray(executive.key_facts)
    ? executive.key_facts
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        text: toText(item.text),
        status: toStatus(item.status, false),
      }))
      .filter((item) => Boolean(item.text))
      .slice(0, 3)
    : [];

  let recommendedActions = Array.isArray(executive.recommended_actions)
    ? executive.recommended_actions
      .filter((item) => item && typeof item === "object")
      .map((item) => ({
        action: toText(item.action),
        impactReason: toText(item.impact_reason),
      }))
      .filter((item) => Boolean(item.action) && Boolean(item.impactReason))
      .slice(0, 2)
    : [];

  while (recommendedActions.length < 2) {
    recommendedActions.push({
      action: "追加分析を実行する",
      impactReason: "意思決定の精度を向上させる",
    });
  }

  const claims = Array.isArray(analyst.claims)
    ? analyst.claims
      .filter((item) => item && typeof item === "object")
      .map((item) => {
        const text = toText(item.text);
        const evidence = normalizeEvidence(item.evidence);
        return {
          text,
          status: toStatus(item.status, evidence.length > 0),
          evidence,
        };
      })
      .filter((item) => Boolean(item.text))
    : [];

  return {
    executive: {
      tldr,
      keyFacts,
      recommendedActions,
    },
    analyst: {
      claims,
    },
  };
}
