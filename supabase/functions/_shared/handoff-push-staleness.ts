/**
 * A handoff notification is only useful while the handoff can still happen.
 * Handoff windows are a few minutes long, and Web Push already asks push
 * services to drop a message after 10 minutes (TTL 600), so an event that
 * waited longer than that in the outbox (the sender was down or not yet
 * configured) is skipped instead of sent late.
 */
export const HANDOFF_PUSH_MAX_AGE_MS = 10 * 60 * 1000;

export function isStaleHandoffPushEvent(
  createdAt: unknown,
  nowMs: number = Date.now(),
): boolean {
  if (typeof createdAt !== "string") {
    return false;
  }
  const createdMs = Date.parse(createdAt);
  if (!Number.isFinite(createdMs)) {
    return false;
  }
  return nowMs - createdMs > HANDOFF_PUSH_MAX_AGE_MS;
}
