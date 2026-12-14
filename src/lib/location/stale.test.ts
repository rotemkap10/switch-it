import { describe, expect, it } from "vitest";

import {
  LIVE_LOCATION_PAUSE_WHILE_NAVIGATING,
  liveLocationFreshness,
  liveLocationStatusLabel,
  liveLocationUpdatedLabel,
} from "@/lib/location/stale";

describe("live location stale labels", () => {
  const t0 = 1_000_000;

  it("waiting before first point uses neutral publisher copy", () => {
    expect(liveLocationFreshness(null, t0)).toBe("waiting");
    expect(liveLocationStatusLabel("waiting")).toBe(
      "ממתינים למיקום הנהג",
    );
    expect(liveLocationUpdatedLabel("waiting", null, t0)).toBe("ממתינים");
  });

  it("live within 10s", () => {
    expect(liveLocationFreshness(t0, t0 + 5_000)).toBe("live");
    expect(liveLocationStatusLabel("live")).toBe("מיקום בזמן אמת");
    expect(liveLocationUpdatedLabel("live", t0, t0 + 5_000)).toBe(
      "עודכן עכשיו",
    );
  });

  it("delayed between 10 and 25s", () => {
    expect(liveLocationFreshness(t0, t0 + 15_000)).toBe("delayed");
    expect(liveLocationStatusLabel("delayed")).toBe("עדכון המיקום מתעכב");
    expect(liveLocationUpdatedLabel("delayed", t0, t0 + 15_000)).toBe(
      "עודכן לפני 15 שניות",
    );
  });

  it("paused after 25s", () => {
    expect(liveLocationFreshness(t0, t0 + 30_000)).toBe("paused");
    expect(liveLocationStatusLabel("paused")).toBe("שיתוף המיקום מושהה");
    expect(liveLocationUpdatedLabel("paused", t0, t0 + 30_000)).toBe(
      "עדכון אחרון לפני 30 שניות",
    );
    expect(LIVE_LOCATION_PAUSE_WHILE_NAVIGATING).toBe(
      "שיתוף המיקום מושהה בזמן שהנהג מנווט",
    );
  });

  it("unavailable uses calm connection copy", () => {
    expect(liveLocationStatusLabel("unavailable")).toBe(
      "מיקום הנהג לא זמין כרגע",
    );
  });
});
