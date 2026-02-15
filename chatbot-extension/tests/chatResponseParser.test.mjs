import test from "node:test";
import assert from "node:assert/strict";

import { parseChatResponse } from "../chatResponseParser.js";

test("parseChatResponse returns message and trace", () => {
  const parsed = parseChatResponse({
    success: true,
    message: "ok",
    trace: [{ tool_name: "list-views" }],
  });

  assert.equal(parsed.message, "ok");
  assert.equal(parsed.trace.length, 1);
});


test("parseChatResponse defaults trace to empty array", () => {
  const parsed = parseChatResponse({
    success: true,
    message: "ok",
  });

  assert.equal(parsed.message, "ok");
  assert.deepEqual(parsed.trace, []);
});


test("parseChatResponse throws on failure", () => {
  assert.throws(
    () => parseChatResponse({ success: false, message: "bad" }),
    /bad/
  );
});
