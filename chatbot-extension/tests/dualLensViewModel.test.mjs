import test from "node:test";
import assert from "node:assert/strict";

import { buildDualLensViewModel } from "../dualLensViewModel.js";

test("buildDualLensViewModel enforces defaults and caps", () => {
  const model = buildDualLensViewModel({
    executive: {
      tldr: ["a", "b", "c", "d"],
      key_facts: [{ text: "f1" }, { text: "f2" }, { text: "f3" }, { text: "f4" }],
      recommended_actions: [{ action: "x", impact_reason: "r" }],
    },
    analyst: { claims: [{ text: "c1", evidence: [] }] },
  });

  assert.equal(model.executive.tldr.length, 3);
  assert.equal(model.executive.keyFacts.length, 3);
  assert.equal(model.executive.recommendedActions.length, 2);
  assert.equal(model.analyst.claims[0].status, "hypothesis");
});
