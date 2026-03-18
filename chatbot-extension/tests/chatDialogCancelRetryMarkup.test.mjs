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
  const mainCss = read("styles.css");
  // Support both monolithic and split styles (via @import)
  const imports = [...mainCss.matchAll(/@import\s+url\(["'](.+?)["']\)/g)];
  const css = imports.length > 0
    ? imports.map(m => read(m[1])).join("\n")
    : mainCss;
  assert.match(css, /\.send-btn-stop/);
  assert.match(css, /\.user-bubble-cancelled/);
});
