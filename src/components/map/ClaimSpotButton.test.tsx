import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FeedbackShell } from "@/components/feedback/FeedbackShell";
import { ClaimSpotButton } from "@/components/map/ClaimSpotButton";
import {
  peekPostClaimNavigationPendingForTests,
  resetPostClaimNavigationForTests,
} from "@/lib/map/post-claim-navigation";
import {
  resetSensoryAdaptersForTests,
  setSensoryAdaptersForTests,
} from "@/lib/sensory/feedback";

const { claimSpotMock, requestLocationMock, routerRefreshMock } = vi.hoisted(
  () => ({
    claimSpotMock: vi.fn(),
    requestLocationMock: vi.fn(),
    routerRefreshMock: vi.fn(),
  }),
);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: routerRefreshMock }),
}));

vi.mock("@/actions/claims", () => ({
  claimSpot: claimSpotMock,
}));

vi.mock("@/lib/map/request-current-device-location", () => ({
  requestCurrentDeviceLocation: (...args: unknown[]) =>
    requestLocationMock(...args),
}));

const requestDiscoverySpotTombstoneMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/map/discovery-spot-tombstone-bus", () => ({
  requestDiscoverySpotTombstone: (...args: unknown[]) =>
    requestDiscoverySpotTombstoneMock(...args),
}));

const spotId = "550e8400-e29b-41d4-a716-446655440000";
const destination = { latitude: 32.085312, longitude: 34.781812 };
const nearbySeeker = { latitude: 32.086, longitude: 34.781812 };
const farSeeker = { latitude: 32.12, longitude: 34.781812 };

function renderClaimButton(
  props: Partial<{
    seekerLocation: { latitude: number; longitude: number } | null;
  }> = {},
) {
  return render(
    <FeedbackShell>
      <ClaimSpotButton
        spotId={spotId}
        latitude={destination.latitude}
        longitude={destination.longitude}
        seekerLocation={props.seekerLocation ?? nearbySeeker}
      />
    </FeedbackShell>,
  );
}

describe("ClaimSpotButton", () => {
  beforeEach(() => {
    claimSpotMock.mockReset();
    requestLocationMock.mockReset();
    routerRefreshMock.mockReset();
    requestDiscoverySpotTombstoneMock.mockReset();
    requestLocationMock.mockResolvedValue({
      ok: true,
      fix: {
        latitude: nearbySeeker.latitude,
        longitude: nearbySeeker.longitude,
        accuracy: 12,
        timestamp: Date.now(),
      },
    });
    resetPostClaimNavigationForTests();
    resetSensoryAdaptersForTests();
  });

  it("renders the friendly primary wording", () => {
    renderClaimButton();

    expect(
      screen.getByRole("button", { name: "אני בדרך" }),
    ).toBeInTheDocument();
  });

  it("requests a fresh location and submits seeker coordinates with the claim", async () => {
    const user = userEvent.setup();
    claimSpotMock.mockResolvedValue({
      success: true,
      claimId: "11111111-1111-4111-8111-111111111111",
      claimExpiresAt: "2026-08-03T12:30:00.000Z",
    });

    renderClaimButton();
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    await waitFor(() => {
      expect(requestLocationMock).toHaveBeenCalled();
      expect(claimSpotMock).toHaveBeenCalledTimes(1);
    });

    const formData = claimSpotMock.mock.calls[0]?.[1] as FormData;
    expect(formData.get("spot_id")).toBe(spotId);
    expect(formData.get("seeker_latitude")).toBe(String(nearbySeeker.latitude));
    expect(formData.get("seeker_longitude")).toBe(
      String(nearbySeeker.longitude),
    );
  });

  it("keeps the claim button available when the seeker is outside the max claim radius", () => {
    renderClaimButton({ seekerLocation: farSeeker });

    expect(
      screen.getByRole("button", { name: "אני בדרך" }),
    ).toBeEnabled();
    expect(screen.queryByTestId("claim-local-error")).not.toBeInTheDocument();
  });

  it("shows the distance message on claim tap when known location is too far without calling the Server Action", async () => {
    const user = userEvent.setup();
    renderClaimButton({ seekerLocation: farSeeker });

    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    const error = await screen.findByTestId("claim-local-error");
    expect(error).toHaveTextContent(
      "אפשר לתפוס חניה רק במרחק של עד 1.5 ק״מ ממנה.",
    );
    expect(error).toHaveTextContent("התקרבו לחניה ונסו שוב.");
    expect(requestLocationMock).not.toHaveBeenCalled();
    expect(claimSpotMock).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "אני בדרך" }),
    ).toBeInTheDocument();
  });

  it("blocks claim when a fresh fix is outside the radius without calling claim_spot", async () => {
    const user = userEvent.setup();
    requestLocationMock.mockResolvedValue({
      ok: true,
      fix: {
        latitude: farSeeker.latitude,
        longitude: farSeeker.longitude,
        accuracy: 12,
        timestamp: Date.now(),
      },
    });

    renderClaimButton({ seekerLocation: null });
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    expect(await screen.findByTestId("claim-local-error")).toHaveTextContent(
      "אפשר לתפוס חניה רק במרחק של עד 1.5 ק״מ ממנה.",
    );
    expect(requestLocationMock).toHaveBeenCalled();
    expect(claimSpotMock).not.toHaveBeenCalled();
  });

  it("shows a location-required message when a fresh fix is unavailable", async () => {
    const user = userEvent.setup();
    requestLocationMock.mockResolvedValue({
      ok: false,
      reason: "denied",
    });

    renderClaimButton({ seekerLocation: null });
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    expect(await screen.findByTestId("claim-local-error")).toHaveTextContent(
      "צריך לשתף מיקום במהלך המסירה.",
    );
    expect(claimSpotMock).not.toHaveBeenCalled();
  });

  it("blocks claim when location is unavailable without creating a claim", async () => {
    const user = userEvent.setup();
    requestLocationMock.mockResolvedValue({
      ok: false,
      reason: "unavailable",
    });

    renderClaimButton({ seekerLocation: null });
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    expect(await screen.findByTestId("claim-local-error")).toHaveTextContent(
      "צריך לשתף מיקום במהלך המסירה.",
    );
    expect(claimSpotMock).not.toHaveBeenCalled();
  });

  it("does not explain live location until a fresh fix is unavailable", () => {
    renderClaimButton({ seekerLocation: null });
    expect(screen.queryByTestId("claim-location-hint")).not.toBeInTheDocument();
    expect(
      screen.queryByText(/צריך לשתף מיקום במהלך המסירה/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "אני בדרך" }),
    ).toBeInTheDocument();
  });

  it("shows a pending disabled state that prevents duplicate submits", async () => {
    const user = userEvent.setup();
    let resolveClaim: (value: {
      success: boolean;
      claimId: string;
      claimExpiresAt: string;
    }) => void = () => {};

    claimSpotMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveClaim = resolve;
        }),
    );

    renderClaimButton();
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    const pendingButton = await screen.findByRole("button", {
      name: /תופסים את החניה…|מאתרים מיקום…/,
    });
    expect(pendingButton).toBeDisabled();

    await waitFor(() => {
      expect(claimSpotMock).toHaveBeenCalledTimes(1);
    });

    await user.click(pendingButton);
    expect(claimSpotMock).toHaveBeenCalledTimes(1);

    resolveClaim({
      success: true,
      claimId: "11111111-1111-4111-8111-111111111111",
      claimExpiresAt: "2026-08-03T12:30:00.000Z",
    });

    expect(await screen.findByText("פותחים את הנסיעה…")).toBeInTheDocument();
    expect(
      await screen.findByTestId("feedback-toast-success"),
    ).toHaveTextContent("אתם בדרך.");
    expect(await screen.findByTestId("navigation-provider-sheet")).toBeInTheDocument();
    expect(peekPostClaimNavigationPendingForTests()).toBeNull();
  });

  it("surfaces stale claim race with friendly toast feedback", async () => {
    const user = userEvent.setup();
    claimSpotMock.mockResolvedValue({
      error: "נהג אחר תפס עכשיו את החניה.",
      errorCode: "SPOT_UNAVAILABLE",
    });

    renderClaimButton();
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    expect(await screen.findByTestId("feedback-toast-error")).toHaveTextContent(
      "נהג אחר תפס עכשיו את החניה.",
    );
    expect(
      screen.getByRole("button", { name: "אני בדרך" }),
    ).toBeInTheDocument();
    expect(peekPostClaimNavigationPendingForTests()).toBeNull();
    expect(screen.queryByTestId("navigation-provider-sheet")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(requestDiscoverySpotTombstoneMock).toHaveBeenCalledWith(
        spotId,
        "claimed",
      );
      expect(routerRefreshMock).toHaveBeenCalled();
    });
  });

  it("surfaces same-listing reclaim with action-level toast feedback", async () => {
    const user = userEvent.setup();
    claimSpotMock.mockResolvedValue({
      error: "כבר ויתרתם על החניה הזו.",
      errorCode: "ALREADY_RELEASED_THIS_SPOT",
    });

    renderClaimButton();
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    expect(await screen.findByTestId("feedback-toast-error")).toHaveTextContent(
      "כבר ויתרתם על החניה הזו.",
    );
    expect(
      screen.getByRole("button", { name: "אני בדרך" }),
    ).toBeInTheDocument();
    expect(peekPostClaimNavigationPendingForTests()).toBeNull();
    await waitFor(() => {
      expect(requestDiscoverySpotTombstoneMock).toHaveBeenCalledWith(
        spotId,
        "self-released",
      );
    });
  });

  it("opens the navigation chooser after a successful claim action", async () => {
    const user = userEvent.setup();
    claimSpotMock.mockResolvedValue({
      success: true,
      claimId: "11111111-1111-4111-8111-111111111111",
      claimExpiresAt: "2026-08-03T12:30:00.000Z",
    });

    renderClaimButton();
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    expect(await screen.findByText("פותחים את הנסיעה…")).toBeInTheDocument();
    expect(
      await screen.findByTestId("feedback-toast-success"),
    ).toHaveTextContent("אתם בדרך.");
    expect(
      screen.queryByRole("button", { name: "אני בדרך" }),
    ).not.toBeInTheDocument();
    expect(await screen.findByTestId("navigation-provider-sheet")).toBeInTheDocument();
    expect(peekPostClaimNavigationPendingForTests()).toBeNull();
  });

  it("does not offer navigation when the claim action fails", async () => {
    const user = userEvent.setup();
    claimSpotMock.mockResolvedValue({
      error: "אין לכם מספיק קרדיטים.",
      errorCode: "INSUFFICIENT_CREDITS",
    });

    renderClaimButton();
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    expect(await screen.findByTestId("feedback-toast-error")).toHaveTextContent(
      "אין לכם מספיק קרדיטים.",
    );
    expect(peekPostClaimNavigationPendingForTests()).toBeNull();
    expect(screen.queryByTestId("navigation-provider-sheet")).not.toBeInTheDocument();
  });

  it("still claims when haptic feedback throws", async () => {
    setSensoryAdaptersForTests({
      playSound: vi.fn(),
      haptic: () => {
        throw new Error("haptic failed");
      },
    });
    const user = userEvent.setup();
    claimSpotMock.mockResolvedValue({
      success: true,
      claimId: "11111111-1111-4111-8111-111111111111",
      claimExpiresAt: "2026-08-03T12:30:00.000Z",
    });

    renderClaimButton();
    await user.click(screen.getByRole("button", { name: "אני בדרך" }));

    await waitFor(() => {
      expect(claimSpotMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText("פותחים את הנסיעה…")).toBeInTheDocument();
  });
});
