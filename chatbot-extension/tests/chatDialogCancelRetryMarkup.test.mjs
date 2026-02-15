import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("..", import.meta.url);

function read(relativePath) {
  return fs.readFileSync(new URL(relativePath, root), "utf8");
}

test("chat dialog keeps a single send button and no dedicated cancel button", () => {
  const html = read("chat-dialog.html");
  assert.match(html, /id="send-btn"/);
  assert.doesNotMatch(html, /id="send-cancel-btn"/);
});

test("styles include stop mode for send button and cancelled user styles", () => {
  const css = read("styles.css");
  assert.match(css, /\.send-btn-stop/);
  assert.match(css, /\.user-bubble-cancelled/);
});
