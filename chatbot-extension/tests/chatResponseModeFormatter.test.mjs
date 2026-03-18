import test from "node:test";
import assert from "node:assert/strict";

import { formatBotReplyForMode } from "../chatResponseModeFormatter.js";

const dualLens = {
  executive: {
    tldr: ["売上が伸長", "西日本が牽引", "在庫回転は低下"],
    key_facts: [
      { text: "Q4売上 +12%", status: "confirmed" },
      { text: "広告効率は改善傾向", status: "hypothesis" },
    ],
    recommended_actions: [
      { action: "西日本向け施策を増強", impact_reason: "売上寄与が最大" },
      { action: "返品要因を深掘り", impact_reason: "粗利改善余地" },
    ],
  },
  analyst: {
    claims: [
      {
        text: "西日本が売上増加を牽引",
        status: "confirmed",
        evidence: [{ trace_sequence: 2, row_refs: [1, 2], query_snippet: "SELECT region, sales ..." }],
      },
    ],
  },
};

test("standard mode keeps original message", () => {
  const out = formatBotReplyForMode({
    message: "通常回答です",
    dualLens,
    responseMode: "standard",
  });

  assert.equal(out, "通常回答です");
});

test("executive mode formats executive-only sections", () => {
  const out = formatBotReplyForMode({
    message: "通常回答です",
    dualLens,
    responseMode: "executive",
  });

  assert.match(out, /TL;DR/);
  assert.match(out, /Key Facts/);
  assert.match(out, /推奨アクション/);
  assert.doesNotMatch(out, /主張と根拠/);
});

test("analyst mode formats analyst-only sections", () => {
  const out = formatBotReplyForMode({
    message: "通常回答です",
    dualLens,
    responseMode: "analyst",
  });

  assert.match(out, /主張と根拠/);
  assert.match(out, /Trace #2/);
  assert.doesNotMatch(out, /TL;DR/);
});

test("mode-specific output falls back to original when dualLens missing", () => {
  const out = formatBotReplyForMode({
    message: "通常回答です",
    dualLens: null,
    responseMode: "executive",
  });

  assert.equal(out, "通常回答です");
});
