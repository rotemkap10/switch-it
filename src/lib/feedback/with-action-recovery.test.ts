import { redirect } from "next/navigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { APP_ERROR_MESSAGES, GENERIC_APP_ERROR } from "@/lib/feedback/error-map";
import * as reporting from "@/lib/monitoring/report-app-event";
import { withActionRecovery } from "@/lib/feedback/with-action-recovery";
import {
  resetStaleClientBuildRecoveryForTests,
  setStaleClientBuildReloadForTests,
} from "@/lib/navigation/stale-client-build";

type State = { error?: string; errorCode?: string; success?: boolean };

function run(action: () => Promise<State>) {
  return withActionRecovery<State>("test_action", action)({}, new FormData());
}

describe("withActionRecovery", () => {
  const reload = vi.fn();

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    reload.mockReset();
    resetStaleClientBuildRecoveryForTests();
    setStaleClientBuildReloadForTests(reload);
  });

  afterEach(() => {
    resetStaleClientBuildRecoveryForTests();
    vi.restoreAllMocks();
  });

  it("passes the action result through", async () => {
    await expect(run(async () => ({ success: true }))).resolves.toEqual({
      success: true,
    });
  });

  it.each(["Failed to fetch", "Load failed"])(
    "turns a dropped connection (%s) into an inline error",
    async (message) => {
      await expect(
        run(async () => {
          throw new TypeError(message);
        }),
      ).resolves.toEqual({
        error: APP_ERROR_MESSAGES.NETWORK,
        errorCode: "NETWORK",
      });
      expect(reload).not.toHaveBeenCalled();
    },
  );

  it("reloads once when the action belongs to an older deploy", async () => {
    const stale = async (): Promise<State> => {
      throw new Error('Server Action "40ab" was not found on the server.');
    };
    await expect(run(stale)).resolves.toMatchObject({
      errorCode: "APP_UPDATED",
    });
    await run(stale);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reports failures with the claim they belong to, and only failures", async () => {
    const report = vi.spyOn(reporting, "reportAppEvent").mockImplementation(() => {});
    const formData = new FormData();
    formData.set("claim_id", "claim-1");
    const wrapped = withActionRecovery<State>("cancel_claim", async (prev) => prev);

    await wrapped({ success: true }, formData);
    expect(report).not.toHaveBeenCalled();

    await wrapped({ error: "Too far", errorCode: "CLAIM_TOO_FAR" }, formData);
    expect(report).toHaveBeenCalledWith({
      kind: "action_failed",
      name: "cancel_claim",
      code: "CLAIM_TOO_FAR",
      claimId: "claim-1",
    });
  });

  it("maps anything else to the generic message", async () => {
    await expect(
      run(async () => {
        throw new Error("boom");
      }),
    ).resolves.toEqual({ error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" });
  });

  it("lets redirects through", async () => {
    await expect(run(async () => redirect("/login"))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
  });
});
