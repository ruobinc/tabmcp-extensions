export function parseChatResponse(data) {
  if (!data?.success) {
    throw new Error(data?.message || "Chat request failed on server");
  }

  return {
    message: typeof data.message === "string" ? data.message : "",
    trace: Array.isArray(data.trace) ? data.trace : [],
    dualLens: data && typeof data.dual_lens === "object" ? data.dual_lens : null,
  };
}
