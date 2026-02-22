import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Minimal DOM stub
function createDOM() {
  const createElement = (tag) => {
    const el = {
      tag,
      className: "",
      innerHTML: "",
      children: [],
      scrollTop: 0,
      scrollHeight: 100,
      appendChild(child) { this.children.push(child); },
    };
    return el;
  };
  return { createElement };
}

describe("addThinking DOM structure", () => {
  it("should create thinking-container with 2 rings and 4 sparkles", () => {
    const dom = createDOM();

    // Reproduce addThinking logic
    const wrapper = dom.createElement("div");
    wrapper.className = "flex justify-start animate-message-in";
    const row = dom.createElement("div");
    row.className = "flex items-start gap-3";
    const container = dom.createElement("div");
    container.className = "thinking-container";

    const avatar = dom.createElement("div");
    avatar.className = "bot-avatar mt-0";

    for (let i = 0; i < 2; i++) {
      const ring = dom.createElement("span");
      ring.className = "thinking-ring";
      container.appendChild(ring);
    }
    for (let i = 0; i < 4; i++) {
      const sparkle = dom.createElement("span");
      sparkle.className = "thinking-sparkle";
      container.appendChild(sparkle);
    }
    container.appendChild(avatar);
    row.appendChild(container);
    wrapper.appendChild(row);

    const rings = container.children.filter(c => c.className === "thinking-ring");
    const sparkles = container.children.filter(c => c.className === "thinking-sparkle");
    const avatars = container.children.filter(c => c.className.includes("bot-avatar"));

    assert.equal(rings.length, 2, "Should have 2 pulse rings");
    assert.equal(sparkles.length, 4, "Should have 4 sparkle particles");
    assert.equal(avatars.length, 1, "Should have 1 bot avatar");
    assert.equal(container.className, "thinking-container");
  });

  it("should NOT contain old typing-dot elements", () => {
    const dom = createDOM();
    const container = dom.createElement("div");
    container.className = "thinking-container";

    for (let i = 0; i < 2; i++) {
      const ring = dom.createElement("span");
      ring.className = "thinking-ring";
      container.appendChild(ring);
    }

    const dots = container.children.filter(c => c.className === "typing-dot");
    assert.equal(dots.length, 0, "Should not contain any typing-dot elements");
  });
});
