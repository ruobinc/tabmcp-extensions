export function shouldRenderDualLens(reply) {
  return Boolean(reply && reply.dualLens && typeof reply.dualLens === "object");
}
