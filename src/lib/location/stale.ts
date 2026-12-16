import {
  LIVE_LOCATION_STALE_DELAYED_MS,
  LIVE_LOCATION_STALE_LIVE_MS,
} from "@/lib/location/constants";

export type LiveLocationFreshness =
  | "waiting"
  | "live"
  | "delayed"
  | "paused"
  | "unavailable";

export const LIVE_LOCATION_WAITING_LABEL = "ממתינים";

export const LIVE_LOCATION_PAUSE_WHILE_NAVIGATING =
  "שיתוף המיקום מושהה בזמן שהנהג מנווט";

export function liveLocationFreshness(
  lastReceivedAtMs: number | null,
  nowMs: number = Date.now(),
): Exclude<LiveLocationFreshness, "unavailable"> {
  if (lastReceivedAtMs === null) {
    return "waiting";
  }
  const age = nowMs - lastReceivedAtMs;
  if (age <= LIVE_LOCATION_STALE_LIVE_MS) {
    return "live";
  }
  if (age <= LIVE_LOCATION_STALE_DELAYED_MS) {
    return "delayed";
  }
  return "paused";
}

export function liveLocationStatusLabel(
  freshness: LiveLocationFreshness,
): string {
  switch (freshness) {
    case "waiting":
      return "ממתינים למיקום הנהג";
    case "live":
      return "מיקום בזמן אמת";
    case "delayed":
      return "עדכון המיקום מתעכב";
    case "paused":
      return "שיתוף המיקום מושהה";
    case "unavailable":
      return "מיקום הנהג לא זמין כרגע";
  }
}

/** Coarse relative age — no sub-second precision. */
export function liveLocationUpdatedLabel(
  freshness: Exclude<LiveLocationFreshness, "unavailable">,
  lastReceivedAtMs: number | null,
  nowMs: number = Date.now(),
): string {
  if (freshness === "waiting" || lastReceivedAtMs === null) {
    return LIVE_LOCATION_WAITING_LABEL;
  }
  if (freshness === "live") {
    return "עודכן עכשיו";
  }
  const seconds = Math.max(1, Math.round((nowMs - lastReceivedAtMs) / 1000));
  if (freshness === "delayed") {
    return `עודכן לפני ${seconds} שניות`;
  }
  return `עדכון אחרון לפני ${seconds} שניות`;
}
