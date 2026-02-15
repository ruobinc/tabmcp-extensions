const DEFAULT_ERROR_MESSAGE = "エラーが発生しました。";

export function getUserFacingErrorMessage(error) {
  const message = typeof error?.message === "string" ? error.message : "";
  if (!message) return DEFAULT_ERROR_MESSAGE;

  if (message.includes("500")) {
    return "サーバーエラーが発生しました。FastAPIサーバーのログを確認してください。";
  }

  if (message.includes("404")) {
    return "FastAPIサーバーに接続できません。サーバーが起動しているか確認してください。";
  }

  if (message.includes("Failed to fetch")) {
    return "FastAPIサーバーに接続できません。http://localhost:8000 で起動しているか確認してください。";
  }

  if (message.includes("network")) {
    return "ネットワークエラーが発生しました。接続を確認してください。";
  }

  return message;
}
