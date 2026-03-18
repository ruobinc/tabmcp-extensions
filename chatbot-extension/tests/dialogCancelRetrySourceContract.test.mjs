import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("..", import.meta.url);

function read(relativePath) {
  return fs.readFileSync(new URL(relativePath, root), "utf8");
}

test("dialog integrates cancel + retry flow contracts", () => {
  const source = read("dialog.js");
  assert.match(source, /setSendButtonMode/);
  assert.match(source, /ensureSendButtonIconElement/);
  assert.match(source, /querySelector\("svg"\)/);
  assert.match(source, /document\.createElement\("i"\)/);
  assert.match(source, /send-btn-stop/);
  assert.match(source, /square/);
  assert.match(source, /sendBtn\.addEventListener\("click"/);
  assert.match(source, /if \(!state\.activeRequest\?\.controller\) return;/);
  assert.match(source, /state\.activeRequest\?\.controller\?\.abort\(\)/);
  assert.match(source, /sendBtn\.disabled = !state\.activeRequest\?\.controller/);
  assert.doesNotMatch(source, /state\.activeRequest\?\.kind !== "send"/);
  assert.match(source, /AbortController/);
  assert.match(source, /retryLastTurn/);
  assert.match(source, /const activeActions = botWrapper\.querySelector\("\.msg-actions"\)/);
  assert.match(source, /botWrapper\.style\.display = "none"/);
  assert.match(source, /const retryThinkingEl = renderer\.addThinking\(\)/);
  assert.match(source, /retryThinkingEl\.remove\(\)/);
  assert.match(source, /botWrapper\.style\.display = ""/);
  assert.match(source, /let completedTurn = null/);
  assert.match(source, /setSending\(false\);[\s\S]*renderer\.createBotMessageActions\(completedTurn\.botWrapper/);
  assert.match(source, /classifyRequestError/);
  assert.match(source, /messageKind/);
  assert.doesNotMatch(source, /renderMarkdownInto\(botBubble,\s*"再試行中\.\.\."\)/);
});
