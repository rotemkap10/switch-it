/**
 * Next turns a failed RSC refresh into a full browser navigation, so calling
 * router.refresh() in a dead zone replaces a live handoff with the offline
 * page. Check that the server answers first; callers are polls or one-shot
 * timers backed by a poll, so a skipped refresh is retried.
 */

/** Static, unauthenticated, and HEAD so the service worker never answers it. */
const REACHABILITY_URL = "/manifest.webmanifest";
const REACHABILITY_TIMEOUT_MS = 4_000;

export async function isServerReachable(): Promise<boolean> {
  // navigator.onLine === true is not proof of a working connection.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REACHABILITY_TIMEOUT_MS);
  try {
    await fetch(REACHABILITY_URL, {
      method: "HEAD",
      cache: "no-store",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function refreshWhenReachable(
  refresh: () => void,
  isStillWanted: () => boolean = () => true,
): Promise<void> {
  if ((await isServerReachable()) && isStillWanted()) {
    refresh();
  }
}
