import test from "node:test";
import assert from "node:assert/strict";

import { getUserFacingErrorMessage } from "../errorMessageMapper.js";

test("preserves backend error details for generic server exceptions", () => {
  const error = new Error("エラーが発生しました: NoRegionError: You must specify a region.");
  const message = getUserFacingErrorMessage(error);

  assert.equal(message, "エラーが発生しました: NoRegionError: You must specify a region.");
});


test("maps 404 errors to connection guidance", () => {
  const error = new Error("FastAPI error (404): Unknown error");
  const message = getUserFacingErrorMessage(error);

  assert.equal(message, "FastAPIサーバーに接続できません。サーバーが起動しているか確認してください。");
});


test("maps failed fetch to connection guidance", () => {
  const error = new Error("Failed to fetch");
  const message = getUserFacingErrorMessage(error);

  assert.equal(message, "FastAPIサーバーに接続できません。http://localhost:8000 で起動しているか確認してください。");
});
