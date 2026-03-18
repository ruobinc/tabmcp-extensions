import test from "node:test";
import assert from "node:assert/strict";

import { shouldRenderDualLens } from "../dualLensMode.js";

test("shouldRenderDualLens returns true only when dualLens exists", () => {
  assert.equal(shouldRenderDualLens({ dualLens: null }), false);
  assert.equal(shouldRenderDualLens({ dualLens: { executive: {}, analyst: {} } }), true);
});
