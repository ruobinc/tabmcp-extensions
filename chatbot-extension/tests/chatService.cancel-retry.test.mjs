import test from "node:test";
import assert from "node:assert/strict";

import { getChatReply, retryLastTurn, resetConversation } from "../chatService.js";

function installLocalStorageStub() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

function installFetchStub(handler) {
  globalThis.fetch = handler;
}

test("getChatReply forwards AbortSignal and drops aborted user turn", async () => {
  installLocalStorageStub();
  resetConversation();

  const controller = new AbortController();
  let callCount = 0;

  installFetchStub(async (_url, init) => {
    callCount += 1;
    if (callCount === 1) {
      assert.equal(init.signal, controller.signal);
    } else {
      assert.equal(init.signal, undefined);
    }

    if (callCount === 1) {
      const error = new Error("aborted");
      error.name = "AbortError";
      throw error;
    }

    const payload = JSON.parse(init.body);
    assert.equal(payload.messages.length, 1);
    assert.equal(payload.messages[0].role, "user");
    assert.equal(payload.messages[0].content, "new ask");

    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, message: "ok", trace: [] }),
    };
  });

  await assert.rejects(
    getChatReply({ message: "cancel me", signal: controller.signal }),
    { name: "AbortError" },
  );

  await getChatReply({ message: "new ask" });
});

test("retryLastTurn replaces last assistant answer and keeps history consistent", async () => {
  installLocalStorageStub();
  resetConversation();

  let callCount = 0;

  installFetchStub(async (_url, init) => {
    callCount += 1;
    const payload = JSON.parse(init.body);

    if (callCount === 1) {
      assert.deepEqual(payload.messages.map((msg) => msg.role), ["user"]);
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, message: "old", trace: [] }),
      };
    }

    if (callCount === 2) {
      assert.deepEqual(payload.messages.map((msg) => msg.role), ["user"]);
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, message: "new", trace: [] }),
      };
    }

    assert.deepEqual(payload.messages.map((msg) => msg.content), ["Q1", "new", "Q2"]);
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: true, message: "done", trace: [] }),
    };
  });

  await getChatReply({ message: "Q1" });
  const retried = await retryLastTurn({ responseMode: "analyst" });
  assert.equal(retried.message, "new");

  await getChatReply({ message: "Q2" });
});
