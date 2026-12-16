import { reportAppEvent } from "@/lib/monitoring/report-app-event";

const LAST_SEEN_KEY = "switch-it:last-seen";
/** Coming back sooner, such as from the navigation app, is the same visit. */
export const APP_VISIT_GAP_MS = 30 * 60_000;

export function reportAppOpened(): void {
  if (document.visibilityState === "hidden") {
    return;
  }
  try {
    const now = Date.now();
    const lastSeen = Number(window.localStorage.getItem(LAST_SEEN_KEY) ?? 0);
    window.localStorage.setItem(LAST_SEEN_KEY, String(now));
    if (now - lastSeen < APP_VISIT_GAP_MS) {
      return;
    }
  } catch {
    return;
  }
  reportAppEvent({ kind: "app_opened", name: "app_opened" });
}
