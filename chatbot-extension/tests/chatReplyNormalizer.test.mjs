import test from "node:test";
import assert from "node:assert/strict";

import { normalizeChatReply } from "../chatReplyNormalizer.js";

test("normalizes object reply with message and trace", () => {
  const input = { message: "hello", trace: [{ tool_name: "list-views" }] };
  const out = normalizeChatReply(input);

  assert.equal(out.message, "hello");
  assert.equal(out.trace.length, 1);
});


test("normalizes legacy string reply", () => {
  const out = normalizeChatReply("hello legacy");

  assert.equal(out.message, "hello legacy");
  assert.deepEqual(out.trace, []);
});


test("normalizes invalid reply to empty safe shape", () => {
  const out = normalizeChatReply(undefined);

  assert.equal(out.message, "");
  assert.deepEqual(out.trace, []);
});
