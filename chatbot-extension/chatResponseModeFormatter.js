function normalizeMode(mode) {
  if (mode === "executive" || mode === "analyst") return mode;
  return "standard";
}

function toStatusLabel(status) {
  return status === "hypothesis" ? "要検証" : "確定";
}

function formatExecutiveReply(dualLens) {
  const executive = dualLens?.executive;
  if (!executive || typeof executive !== "object") return "";

  const tldr = Array.isArray(executive.tldr) ? executive.tldr.filter(Boolean).slice(0, 3) : [];
  const keyFacts = Array.isArray(executive.key_facts) ? executive.key_facts.slice(0, 3) : [];
  const actions = Array.isArray(executive.recommended_actions) ? executive.recommended_actions.slice(0, 2) : [];

  const lines = [];
  lines.push("## TL;DR");
  if (tldr.length > 0) {
    tldr.forEach((item, idx) => lines.push(`${idx + 1}. ${item}`));
  } else {
    lines.push("- 要約を生成できませんでした。");
  }

  lines.push("");
  lines.push("## Key Facts");
  if (keyFacts.length > 0) {
    keyFacts.forEach((item) => {
      const text = typeof item?.text === "string" ? item.text : "";
      if (!text) return;
      lines.push(`- [${toStatusLabel(item.status)}] ${text}`);
    });
  } else {
    lines.push("- 情報なし");
  }

  lines.push("");
  lines.push("## 推奨アクション");
  if (actions.length > 0) {
    actions.forEach((item, idx) => {
      const action = typeof item?.action === "string" ? item.action : "";
      const reason = typeof item?.impact_reason === "string" ? item.impact_reason : "";
      if (!action) return;
      lines.push(`${idx + 1}. ${action}`);
      if (reason) lines.push(`   - 理由: ${reason}`);
    });
  } else {
    lines.push("- 情報なし");
  }

  return lines.join("\n");
}

function formatAnalystReply(dualLens) {
  const analyst = dualLens?.analyst;
  if (!analyst || typeof analyst !== "object") return "";

  const claims = Array.isArray(analyst.claims) ? analyst.claims : [];
  const lines = [];
  lines.push("## 主張と根拠");

  if (claims.length === 0) {
    lines.push("- 表示できる主張がありません。");
    return lines.join("\n");
  }

  claims.forEach((claim, idx) => {
    const text = typeof claim?.text === "string" ? claim.text : "";
    if (!text) return;
    lines.push(`${idx + 1}. ${text}`);
    lines.push(`   - ステータス: ${toStatusLabel(claim.status)}`);

    const evidence = Array.isArray(claim.evidence) ? claim.evidence : [];
    if (evidence.length === 0) {
      lines.push("   - 根拠: なし");
      return;
    }

    lines.push("   - 根拠:");
    evidence.forEach((item) => {
      const sequence = Number(item?.trace_sequence);
      const rowRefs = Array.isArray(item?.row_refs) ? item.row_refs : [];
      const snippet = typeof item?.query_snippet === "string" ? item.query_snippet : "";
      lines.push(`     - Trace #${Number.isNaN(sequence) ? "-" : sequence}`);
      if (rowRefs.length > 0) lines.push(`       - rows: ${rowRefs.join(", ")}`);
      if (snippet) lines.push(`       - query: ${snippet}`);
    });
  });

  return lines.join("\n");
}

export function formatBotReplyForMode({ message, dualLens, responseMode }) {
  const safeMessage = typeof message === "string" ? message : "";
  const mode = normalizeMode(responseMode);

  if (mode === "standard") return safeMessage;
  if (!dualLens || typeof dualLens !== "object") return safeMessage;

  if (mode === "executive") {
    const formatted = formatExecutiveReply(dualLens);
    return formatted || safeMessage;
  }

  const formatted = formatAnalystReply(dualLens);
  return formatted || safeMessage;
}
