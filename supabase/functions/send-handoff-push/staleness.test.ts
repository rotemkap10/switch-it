import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  HANDOFF_PUSH_MAX_AGE_MS,
  isStaleHandoffPushEvent,
} from "../_shared/handoff-push-staleness";

const now = Date.parse("2026-12-16T08:00:00.000Z");

describe("isStaleHandoffPushEvent", () => {
  it("sends events from the last 10 minutes", () => {
    expect(isStaleHandoffPushEvent("2026-12-16T07:59:30.000Z", now)).toBe(false);
    expect(
      isStaleHandoffPushEvent(new Date(now - HANDOFF_PUSH_MAX_AGE_MS).toISOString(), now),
    ).toBe(false);
  });

  it("skips events that waited longer, like a backlog from before the sender was set up", () => {
    expect(
      isStaleHandoffPushEvent(new Date(now - HANDOFF_PUSH_MAX_AGE_MS - 1).toISOString(), now),
    ).toBe(true);
    expect(isStaleHandoffPushEvent("2026-09-23T18:37:16.829+00:00", now)).toBe(true);
  });

  it("does not skip when the time is missing or unreadable", () => {
    expect(isStaleHandoffPushEvent(null, now)).toBe(false);
    expect(isStaleHandoffPushEvent("not a date", now)).toBe(false);
  });

  it("matches the Web Push TTL", () => {
    const webPush = readFileSync(resolve(__dirname, "../_shared/web-push.ts"), "utf8");
    expect(webPush).toMatch(/TTL["']?:?\s*["']?600|600/);
    expect(HANDOFF_PUSH_MAX_AGE_MS).toBe(600_000);
  });
});

describe("send-handoff-push", () => {
  const source = readFileSync(resolve(__dirname, "index.ts"), "utf8");

  it("checks the age before looking up devices", () => {
    const stale = source.indexOf("isStaleHandoffPushEvent(event.created_at)");
    const devices = source.indexOf('.from("push_devices")');
    expect(stale).toBeGreaterThan(0);
    expect(stale).toBeLessThan(devices);
    expect(source).toContain('error: "stale"');
  });
});
