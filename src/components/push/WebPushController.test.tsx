import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  supportMock,
  permissionMock,
  syncMock,
  enableMock,
  reconcileMock,
  routerPush,
  routerRefresh,
} = vi.hoisted(() => ({
  supportMock: vi.fn(() => "supported"),
  permissionMock: vi.fn(() => "prompt"),
  syncMock: vi.fn(async () => true),
  enableMock: vi.fn(async () => ({ permission: "granted", subscribed: true })),
  reconcileMock: vi.fn(),
  routerPush: vi.fn(),
  routerRefresh: vi.fn(),
}));

vi.mock("@/lib/push/web-push-client", () => ({
  getWebPushSupport: () => supportMock(),
  getWebPushPermission: () => permissionMock(),
  syncWebPushSubscription: () => syncMock(),
  enableWebPush: () => enableMock(),
}));
vi.mock("@/lib/push/reconcile", () => ({
  reconcileHandoffFromPush: (...args: unknown[]) => reconcileMock(...args),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
}));

import { WebPushController } from "@/components/push/WebPushController";
import { offerHandoffPushPrepromptBeforeHandoff } from "@/lib/push/preprompt-bus";
import { resetHandoffPushPrepromptShownForTests } from "@/lib/push/preprompt-storage";

const CLAIM = "11111111-1111-4111-8111-111111111111";
let swTarget: EventTarget;

describe("WebPushController", () => {
  beforeEach(() => {
    resetHandoffPushPrepromptShownForTests();
    supportMock.mockReturnValue("supported");
    permissionMock.mockReturnValue("prompt");
    syncMock.mockClear();
    enableMock.mockClear();
    reconcileMock.mockReset();
    routerPush.mockClear();
    routerRefresh.mockClear();
    swTarget = new EventTarget();
    Object.defineProperty(window.navigator, "serviceWorker", {
      value: swTarget,
      configurable: true,
    });
  });

  it("renders nothing where web push is not available", async () => {
    supportMock.mockReturnValue("needs-home-screen");
    render(<WebPushController userId="u" hasActiveHandoff />);
    await act(async () => {});
    expect(screen.queryByTestId("handoff-push-preprompt")).toBeNull();
    expect(syncMock).not.toHaveBeenCalled();
  });

  it("re-saves the subscription when permission was already given", async () => {
    permissionMock.mockReturnValue("granted");
    render(<WebPushController userId="u" hasActiveHandoff={false} />);
    await waitFor(() => expect(syncMock).toHaveBeenCalledTimes(1));
  });

  it("offers notifications before a claim and asks the browser on enable", async () => {
    render(<WebPushController userId="u" hasActiveHandoff={false} />);
    await act(async () => {});
    let offered = false;
    const offer = offerHandoffPushPrepromptBeforeHandoff().then(() => {
      offered = true;
    });
    await userEvent.click(await screen.findByRole("button", { name: "הפעלת התראות" }));
    await offer;
    expect(offered).toBe(true);
    expect(enableMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByTestId("handoff-push-preprompt")).toBeNull());
  });

  it("does not offer again after 'not now'", async () => {
    render(<WebPushController userId="u" hasActiveHandoff={false} />);
    await act(async () => {});
    const first = offerHandoffPushPrepromptBeforeHandoff();
    await userEvent.click(await screen.findByRole("button", { name: "לא עכשיו" }));
    await first;
    await offerHandoffPushPrepromptBeforeHandoff();
    expect(screen.queryByTestId("handoff-push-preprompt")).toBeNull();
    expect(enableMock).not.toHaveBeenCalled();
  });

  it("warns during a handoff when notifications are blocked", async () => {
    permissionMock.mockReturnValue("denied");
    render(<WebPushController userId="u" hasActiveHandoff />);
    expect(await screen.findByTestId("handoff-push-notifications-off")).toBeInTheDocument();
  });

  it("opens the handoff when a notification is tapped", async () => {
    permissionMock.mockReturnValue("granted");
    render(<WebPushController userId="u" hasActiveHandoff={false} />);
    await waitFor(() => expect(syncMock).toHaveBeenCalled());
    act(() => {
      swTarget.dispatchEvent(
        new MessageEvent("message", {
          data: {
            source: "switch-it-push",
            kind: "clicked",
            data: { type: "driver_claimed", claimId: CLAIM, spotId: "", recipientRole: "publisher" },
          },
        }),
      );
    });
    expect(reconcileMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "driver_claimed", claimId: CLAIM, recipientRole: "publisher" }),
      expect.any(Function),
    );
  });

  it("refreshes when a push arrives while the app is open, and ignores other messages", async () => {
    permissionMock.mockReturnValue("granted");
    render(<WebPushController userId="u" hasActiveHandoff={false} />);
    await waitFor(() => expect(syncMock).toHaveBeenCalled());
    act(() => {
      swTarget.dispatchEvent(new MessageEvent("message", { data: { source: "other" } }));
    });
    expect(routerRefresh).not.toHaveBeenCalled();
    act(() => {
      swTarget.dispatchEvent(
        new MessageEvent("message", {
          data: {
            source: "switch-it-push",
            kind: "received",
            data: { type: "seeker_cancelled", claimId: CLAIM, spotId: "", recipientRole: "publisher" },
          },
        }),
      );
    });
    expect(routerRefresh).toHaveBeenCalledTimes(1);
  });
});
