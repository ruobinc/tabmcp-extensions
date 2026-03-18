import test from "node:test";
import assert from "node:assert/strict";

import {
  createTurnId,
  canShowRetryAction,
  getUserBubbleClass,
  shouldRenderBotActions,
  classifyRequestError,
} from "../messageActionState.js";

test("canShowRetryAction returns true only for latest bot turn", () => {
  const latestTurnId = createTurnId(4);

  assert.equal(canShowRetryAction({ role: "bot", turnId: latestTurnId, latestTurnId, sending: false }), true);
  assert.equal(canShowRetryAction({ role: "bot", turnId: createTurnId(3), latestTurnId, sending: false }), false);
  assert.equal(canShowRetryAction({ role: "user", turnId: latestTurnId, latestTurnId, sending: false }), false);
  assert.equal(canShowRetryAction({ role: "bot", turnId: latestTurnId, latestTurnId, sending: true }), false);
});

test("getUserBubbleClass adds cancelled modifier", () => {
  assert.equal(getUserBubbleClass("normal"), "user-bubble");
  assert.equal(getUserBubbleClass("cancelled"), "user-bubble user-bubble-cancelled");
});

test("shouldRenderBotActions disables actions for notice/system bot messages", () => {
  assert.equal(shouldRenderBotActions({ role: "bot", messageKind: "reply" }), true);
  assert.equal(shouldRenderBotActions({ role: "bot", messageKind: "notice" }), false);
  assert.equal(shouldRenderBotActions({ role: "user", messageKind: "reply" }), false);
});

test("classifyRequestError treats AbortError as cancelled", () => {
  const aborted = new Error("aborted");
  aborted.name = "AbortError";
  assert.equal(classifyRequestError(aborted), "cancelled");
  assert.equal(classifyRequestError(new Error("500")), "failed");
});

