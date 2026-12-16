import { describe, expect, it, vi } from "vitest";

const stopHandoffTrackingBestEffort = vi.fn(async () => undefined);
const disableCurrentPushDevice = vi.fn(async () => undefined);

vi.mock("@/lib/location/handoff-location-service", () => ({
  stopHandoffTrackingBestEffort: (...args: unknown[]) =>
    stopHandoffTrackingBestEffort(...args),
}));

vi.mock("@/lib/push/register-device", () => ({
  disableCurrentPushDevice: (...args: unknown[]) =>
    disableCurrentPushDevice(...args),
}));

const nativeEnabled = vi.fn(() => true);
const disableWebPushOnLogout = vi.fn(async () => undefined);

vi.mock("@/lib/push/is-native-push-platform", () => ({
  isNativePushEnabledForPlatform: () => nativeEnabled(),
}));

vi.mock("@/lib/push/web-push-client", () => ({
  disableWebPushOnLogout: () => disableWebPushOnLogout(),
}));

import { onLogoutSubmit } from "@/lib/location/stop-handoff-on-logout";

describe("logout stops native handoff tracking", () => {
  it("F. stops tracking on logout submit", () => {
    onLogoutSubmit();
    expect(stopHandoffTrackingBestEffort).toHaveBeenCalledWith("logout");
    expect(disableCurrentPushDevice).toHaveBeenCalled();
    expect(disableWebPushOnLogout).not.toHaveBeenCalled();
  });

  it("turns off web push on the web", () => {
    nativeEnabled.mockReturnValue(false);
    disableCurrentPushDevice.mockClear();
    onLogoutSubmit();
    expect(disableWebPushOnLogout).toHaveBeenCalled();
    expect(disableCurrentPushDevice).not.toHaveBeenCalled();
  });
});
