import test from "node:test";
import assert from "node:assert/strict";

import { normalizeChatReply } from "../chatReplyNormalizer.js";

test("normalizes object reply with message and trace", () => {
  const input = {
    message: "hello",
    trace: [{ tool_name: "list-views" }],
    dualLens: { executive: { tldr: ["a"], key_facts: [], recommended_actions: [] }, analyst: { claims: [] } },
  };
  const out = normalizeChatReply(input);

  assert.equal(out.message, "hello");
  assert.equal(out.trace.length, 1);
  assert.equal(out.dualLens.executive.tldr[0], "a");
});


test("normalizes legacy string reply", () => {
  const out = normalizeChatReply("hello legacy");

  assert.equal(out.message, "hello legacy");
  assert.deepEqual(out.trace, []);
  assert.equal(out.dualLens, null);
});


test("normalizes invalid reply to empty safe shape", () => {
  const out = normalizeChatReply(undefined);

  assert.equal(out.message, "");
  assert.deepEqual(out.trace, []);
  assert.equal(out.dualLens, null);
});
