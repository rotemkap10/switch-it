import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";

import {
  INITIAL_HANDOFF_WINDOW_MINUTES,
  INITIAL_HANDOFF_GRACE_MINUTES,
  MAX_HANDOFF_WINDOW_MINUTES,
  HANDOFF_EXTENSION_MINUTES,
  DEPARTURE_LATENESS_MINUTES,
  availableExtensionMs,
  canOfferHandoffExtension,
  formatHandoffExtensionButtonLabel,
  handoffHardCapMs,
} from "@/lib/spots/constants";

describe("handoff waiting constants", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-03T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the deprecated window aliases aligned", () => {
    expect(INITIAL_HANDOFF_WINDOW_MINUTES).toBe(3);
    expect(INITIAL_HANDOFF_GRACE_MINUTES).toBe(INITIAL_HANDOFF_WINDOW_MINUTES);
    expect(DEPARTURE_LATENESS_MINUTES).toBe(INITIAL_HANDOFF_WINDOW_MINUTES);
  });

  it("caps the live window from the actual start, not the estimate", () => {
    const started = "2026-08-03T12:06:00.000Z";
    expect(handoffHardCapMs(started)).toBe(
      Date.parse("2026-08-03T12:11:00.000Z"),
    );
    expect(MAX_HANDOFF_WINDOW_MINUTES).toBe(5);
    expect(HANDOFF_EXTENSION_MINUTES).toBe(2);
  });

  it("does not shorten a legacy live deadline already at the hard cap", () => {
    const started = "2026-08-03T12:10:00.000Z";
    const legacyExpires = "2026-08-03T12:15:00.000Z";
    expect(availableExtensionMs(started, legacyExpires)).toBe(0);
    expect(formatHandoffExtensionButtonLabel(started, legacyExpires)).toBeNull();
  });

  it("offers exactly +2 minutes toward the 5-minute hard cap", () => {
    const started = "2026-08-03T12:10:00.000Z";
    const initial = "2026-08-03T12:13:00.000Z";
    const atCap = "2026-08-03T12:15:00.000Z";

    expect(availableExtensionMs(started, initial)).toBe(2 * 60_000);
    expect(formatHandoffExtensionButtonLabel(started, initial)).toBe(
      "להמתין עוד 2 דק׳",
    );
    expect(availableExtensionMs(started, atCap)).toBe(0);
    expect(formatHandoffExtensionButtonLabel(started, atCap)).toBeNull();
  });

  it("uses truthful partial copy when headroom is not a whole minute", () => {
    const started = "2026-08-03T12:10:00.000Z";
    const expires = "2026-08-03T12:14:30.000Z";
    expect(availableExtensionMs(started, expires)).toBe(30_000);
    expect(formatHandoffExtensionButtonLabel(started, expires)).toBe(
      "להמתין עוד 0:30",
    );
  });

  it("only offers extension after the actual start, once, while claimed", () => {
    const started = "2026-08-03T12:10:00.000Z";
    const expires = "2026-08-03T12:13:00.000Z";

    expect(
      canOfferHandoffExtension({
        handoffStartedAtIso: null,
        expiresAtIso: expires,
        claimed: true,
        nowMs: Date.parse("2026-08-03T12:11:00.000Z"),
      }),
    ).toBe(false);

    expect(
      canOfferHandoffExtension({
        handoffStartedAtIso: started,
        expiresAtIso: expires,
        claimed: true,
        nowMs: Date.parse("2026-08-03T12:11:00.000Z"),
      }),
    ).toBe(true);

    expect(
      canOfferHandoffExtension({
        handoffStartedAtIso: started,
        extensionUsedAtIso: "2026-08-03T12:12:00.000Z",
        expiresAtIso: "2026-08-03T12:15:00.000Z",
        claimed: true,
        nowMs: Date.parse("2026-08-03T12:13:00.000Z"),
      }),
    ).toBe(false);

    expect(
      canOfferHandoffExtension({
        handoffStartedAtIso: started,
        expiresAtIso: expires,
        claimed: false,
        nowMs: Date.parse("2026-08-03T12:11:00.000Z"),
      }),
    ).toBe(false);

    expect(
      canOfferHandoffExtension({
        handoffStartedAtIso: started,
        expiresAtIso: expires,
        claimed: true,
        nowMs: Date.parse("2026-08-03T12:13:00.000Z"),
      }),
    ).toBe(false);
  });
});
