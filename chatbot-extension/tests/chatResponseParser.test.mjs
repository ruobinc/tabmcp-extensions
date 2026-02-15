import test from "node:test";
import assert from "node:assert/strict";

import { parseChatResponse } from "../chatResponseParser.js";

test("parseChatResponse returns message and trace", () => {
  const parsed = parseChatResponse({
    success: true,
    message: "ok",
    trace: [{ tool_name: "list-views" }],
    dual_lens: { executive: { tldr: ["a"], key_facts: [], recommended_actions: [] }, analyst: { claims: [] } },
  });

  assert.equal(parsed.message, "ok");
  assert.equal(parsed.trace.length, 1);
  assert.equal(parsed.dualLens.executive.tldr[0], "a");
});


test("parseChatResponse defaults trace to empty array", () => {
  const parsed = parseChatResponse({
    success: true,
    message: "ok",
  });

  assert.equal(parsed.message, "ok");
  assert.deepEqual(parsed.trace, []);
  assert.equal(parsed.dualLens, null);
});


test("parseChatResponse throws on failure", () => {
  assert.throws(
    () => parseChatResponse({ success: false, message: "bad" }),
    /bad/
  );
});
