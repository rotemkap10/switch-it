import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { supportMock, permissionMock, enableMock } = vi.hoisted(() => ({
  supportMock: vi.fn(() => "supported"),
  permissionMock: vi.fn(() => "prompt"),
  enableMock: vi.fn(async () => ({ permission: "granted", subscribed: true })),
}));

vi.mock("@/lib/push/is-native-push-platform", () => ({
  isNativePushPlatform: () => false,
  isNativePushEnabledForPlatform: () => false,
  nativePushPlatform: () => null,
}));
vi.mock("@/lib/push/native-plugin", () => ({ checkNativePushPermission: vi.fn() }));
vi.mock("@/lib/push/web-push-client", () => ({
  getWebPushSupport: () => supportMock(),
  getWebPushPermission: () => permissionMock(),
  enableWebPush: () => enableMock(),
}));

import { NotificationsStatus } from "./NotificationsStatus";

async function status() {
  const node = screen.getByTestId("profile-notifications-status");
  await waitFor(() => expect(node.dataset.state).not.toBe("checking"));
  return node;
}

describe("NotificationsStatus on the web", () => {
  beforeEach(() => {
    supportMock.mockReturnValue("supported");
    permissionMock.mockReturnValue("prompt");
    enableMock.mockReset().mockResolvedValue({ permission: "granted", subscribed: true });
  });

  it("offers to turn notifications on and shows them active after", async () => {
    render(<NotificationsStatus />);
    expect((await status()).textContent).toContain("כבויות");
    await userEvent.click(screen.getByTestId("enable-web-push"));
    await waitFor(() => expect(screen.getByText("פעילות")).toBeInTheDocument());
    expect(screen.queryByTestId("enable-web-push")).toBeNull();
  });

  it("lets the user retry when the subscription was not saved", async () => {
    enableMock.mockResolvedValue({ permission: "granted", subscribed: false });
    render(<NotificationsStatus />);
    await status();
    await userEvent.click(screen.getByTestId("enable-web-push"));
    await waitFor(() => expect(screen.getByText("לא הצלחנו להפעיל")).toBeInTheDocument());
    expect(screen.getByTestId("enable-web-push")).toBeInTheDocument();
  });

  it("explains how to unblock notifications in the browser", async () => {
    permissionMock.mockReturnValue("denied");
    render(<NotificationsStatus />);
    expect((await status()).textContent).toContain("בהגדרות הדפדפן");
    expect(screen.queryByTestId("enable-web-push")).toBeNull();
  });

  it("tells iPhone users to add the app to the Home Screen", async () => {
    supportMock.mockReturnValue("needs-home-screen");
    render(<NotificationsStatus />);
    expect((await status()).textContent).toContain("הוספה למסך הבית");
    expect(screen.queryByTestId("enable-web-push")).toBeNull();
  });
});
