import { flushAppEvents } from "@/lib/monitoring/report-app-event";
import { reportAppOpened } from "@/lib/monitoring/report-app-opened";
import { reportClientError } from "@/lib/monitoring/report-client-error";

/** Runs before hydration, so errors during startup are caught too. */

window.addEventListener("error", (event) => {
  reportClientError(event.error ?? event.message, "window_error");
});
window.addEventListener("unhandledrejection", (event) => {
  reportClientError(event.reason, "unhandled_rejection");
});

window.addEventListener("online", () => void flushAppEvents());
document.addEventListener("visibilitychange", reportAppOpened);

// Leave startup bandwidth to the map.
window.setTimeout(() => {
  reportAppOpened();
  void flushAppEvents();
}, 3_000);

/** Events queued before sign-in are delivered on the next navigation. */
export function onRouterTransitionStart(): void {
  void flushAppEvents();
}
