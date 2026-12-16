import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
const getSession = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ rpc, auth: { getSession } }),
}));

import {
  APP_EVENT_MAX_AGE_MS,
  APP_EVENT_QUEUE_KEY,
  flushAppEvents,
  reportAppEvent,
  resetAppEventsForTests,
} from "@/lib/monitoring/report-app-event";
import { APP_VISIT_GAP_MS, reportAppOpened } from "@/lib/monitoring/report-app-opened";
import { reportClientError } from "@/lib/monitoring/report-client-error";

const claimId = "11111111-1111-4111-8111-111111111111";
const queued = () =>
  JSON.parse(localStorage.getItem(APP_EVENT_QUEUE_KEY) ?? "[]") as unknown[];

describe("app event reporting", () => {
  beforeEach(() => {
    localStorage.clear();
    resetAppEventsForTests();
    rpc.mockReset().mockResolvedValue({ error: null, status: 204 });
    getSession.mockReset().mockResolvedValue({ data: { session: {} } });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends an event and clears it from the device", async () => {
    reportAppEvent({
      kind: "action_failed",
      name: "complete_claim",
      code: "UNKNOWN",
      message: "at 32.085312",
      claimId,
    });
    await flushAppEvents();

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith(
      "report_app_event",
      expect.objectContaining({
        p_kind: "action_failed",
        p_name: "complete_claim",
        p_message: "at [number]",
        p_claim_id: claimId,
      }),
    );
    expect(queued()).toHaveLength(0);
  });

  it("keeps events while the server is unreachable and sends them later", async () => {
    rpc.mockResolvedValueOnce({ error: { message: "Failed to fetch" }, status: 0 });
    reportAppEvent({ kind: "action_failed", name: "claim_spot", code: "NETWORK" });
    await flushAppEvents();
    expect(queued()).toHaveLength(1);

    await flushAppEvents();
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(queued()).toHaveLength(0);
  });

  it("waits for sign-in, then delivers", async () => {
    getSession.mockResolvedValueOnce({ data: { session: null } });
    reportAppEvent({ kind: "client_error", name: "window_error" });
    await flushAppEvents();
    expect(rpc).not.toHaveBeenCalled();

    await flushAppEvents();
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("drops rejected and day-old events instead of retrying forever", async () => {
    rpc.mockResolvedValue({ error: { message: "bad" }, status: 400 });
    reportAppEvent({ kind: "load_failed", name: "map_spots" });
    await flushAppEvents();
    expect(queued()).toHaveLength(0);

    localStorage.setItem(
      APP_EVENT_QUEUE_KEY,
      JSON.stringify([{ key: "old", atMs: Date.now() - APP_EVENT_MAX_AGE_MS - 1 }]),
    );
    rpc.mockClear();
    await flushAppEvents();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("reports a repeating client error once and skips browser noise", async () => {
    const error = new Error("boom");
    reportClientError(error, "window_error");
    reportClientError(error, "window_error");
    reportClientError("ResizeObserver loop limit exceeded", "window_error");
    reportClientError(
      Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;/map" }),
      "unhandled_rejection",
    );
    await flushAppEvents();
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("counts a return from the navigation app as the same visit", async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    reportAppOpened();
    clock.mockReturnValue(now + 10 * 60_000);
    reportAppOpened();
    await flushAppEvents();
    expect(rpc).toHaveBeenCalledTimes(1);

    clock.mockReturnValue(now + 10 * 60_000 + APP_VISIT_GAP_MS);
    reportAppOpened();
    await flushAppEvents();
    expect(rpc).toHaveBeenCalledTimes(2);
  });
});
