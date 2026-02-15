export function createTurnId(sequence) {
  return `turn-${sequence}`;
}

export function canShowRetryAction({ role, turnId, latestTurnId, sending }) {
  if (sending) return false;
  if (role !== "bot") return false;
  if (!turnId || !latestTurnId) return false;
  return turnId === latestTurnId;
}

export function getUserBubbleClass(status) {
  return status === "cancelled" ? "user-bubble user-bubble-cancelled" : "user-bubble";
}

export function shouldRenderBotActions({ role, messageKind = "reply" }) {
  return role === "bot" && messageKind === "reply";
}

export function classifyRequestError(error) {
  return error?.name === "AbortError" ? "cancelled" : "failed";
}

