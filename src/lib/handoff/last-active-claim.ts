import type { HandoffCompletionRole } from "@/lib/handoff/handoff-completion-success";

/**
 * Remembers the claim this device was following, so its outcome can still be
 * shown after Realtime was suspended or iOS evicted the page during navigation.
 * Cleared when the outcome overlay is dismissed, not when it is presented: the
 * page can be evicted while the overlay is still waiting behind another app.
 * Holds ids only — never plates or coordinates.
 */
const KEY_PREFIX = "switch-it:last-active-claim:";

/** Older outcomes are not worth interrupting for; they stay in History. */
export const LAST_ACTIVE_CLAIM_MAX_AGE_MS = 60 * 60_000;

type StoredClaim = { claimId: string; userId: string; atMs: number };

export function rememberActiveClaim(
  role: HandoffCompletionRole,
  userId: string,
  claimId: string,
): void {
  try {
    const value: StoredClaim = { claimId, userId, atMs: Date.now() };
    window.localStorage.setItem(KEY_PREFIX + role, JSON.stringify(value));
  } catch {
    // Storage unavailable: Realtime still shows the outcome while in view.
  }
}

function readStored(role: HandoffCompletionRole): Partial<StoredClaim> | null {
  try {
    const raw = window.localStorage.getItem(KEY_PREFIX + role);
    return raw ? (JSON.parse(raw) as Partial<StoredClaim> | null) : null;
  } catch {
    return null;
  }
}

export function readLastActiveClaim(
  role: HandoffCompletionRole,
  userId: string,
): string | null {
  const stored = readStored(role);
  if (
    typeof stored?.claimId !== "string" ||
    typeof stored.atMs !== "number" ||
    stored.userId !== userId ||
    Date.now() - stored.atMs > LAST_ACTIVE_CLAIM_MAX_AGE_MS
  ) {
    return null;
  }
  return stored.claimId;
}

export function forgetLastActiveClaim(
  role: HandoffCompletionRole,
  claimId: string,
): void {
  if (readStored(role)?.claimId !== claimId) {
    return;
  }
  try {
    window.localStorage.removeItem(KEY_PREFIX + role);
  } catch {
    // ignore
  }
}
