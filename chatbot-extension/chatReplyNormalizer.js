export function normalizeChatReply(reply) {
  if (typeof reply === "string") {
    return {
      message: reply,
      trace: [],
    };
  }

  if (reply && typeof reply === "object") {
    return {
      message: typeof reply.message === "string" ? reply.message : "",
      trace: Array.isArray(reply.trace) ? reply.trace : [],
    };
  }

  return {
    message: "",
    trace: [],
  };
}
