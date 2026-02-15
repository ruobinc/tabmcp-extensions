export function normalizeChatReply(reply) {
  if (typeof reply === "string") {
    return {
      message: reply,
      trace: [],
      dualLens: null,
    };
  }

  if (reply && typeof reply === "object") {
    return {
      message: typeof reply.message === "string" ? reply.message : "",
      trace: Array.isArray(reply.trace) ? reply.trace : [],
      dualLens: reply.dualLens && typeof reply.dualLens === "object" ? reply.dualLens : null,
    };
  }

  return {
    message: "",
    trace: [],
    dualLens: null,
  };
}
