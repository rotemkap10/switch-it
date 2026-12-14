import type { SeekerLocationPayload } from "@/lib/location/payload";

export type SeekerLocationOrdering = {
  sequence: number;
  sentAt: number;
};

/**
 * Next seeker sequence: epoch-ms based so it keeps increasing across reloads,
 * remounts, and tracker restarts for the same claim. The server and publisher
 * drop any sequence at or below the last one accepted, so a counter restarting
 * at 1 would freeze the publisher's marker.
 * Native trackers (Android / iOS plugin) use the same rule.
 */
export function nextSeekerLocationSequence(
  previous: number,
  nowMs: number = Date.now(),
): number {
  return Math.max(previous + 1, Math.floor(nowMs));
}

/** Shared ordering for Broadcast payloads and DB snapshots (sequence, then sentAt). */
export function isNewerSeekerLocation(
  incoming: SeekerLocationOrdering,
  current: SeekerLocationOrdering | null | undefined,
): boolean {
  if (!current) {
    return true;
  }
  if (incoming.sequence > current.sequence) {
    return true;
  }
  if (incoming.sequence < current.sequence) {
    return false;
  }
  return incoming.sentAt >= current.sentAt;
}

export function pickNewerSeekerLocation(
  a: SeekerLocationPayload | null,
  b: SeekerLocationPayload | null,
): SeekerLocationPayload | null {
  if (!a) {
    return b;
  }
  if (!b) {
    return a;
  }
  return isNewerSeekerLocation(b, a) ? b : a;
}
