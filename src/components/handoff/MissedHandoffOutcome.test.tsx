import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const maybeSingleMock = vi.hoisted(() => vi.fn());
const eqMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/map",
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({
        eq: (...args: unknown[]) => {
          eqMock(...args);
          return { maybeSingle: maybeSingleMock };
        },
      }),
    }),
  }),
}));

vi.mock("@/lib/sensory/feedback", () => ({ sensoryHandoffCompleted: vi.fn() }));

import { HandoffCompletionSuccessController } from "@/components/handoff/HandoffCompletionSuccessController";
import { HandoffTerminalEndedController } from "@/components/handoff/HandoffTerminalEndedController";
import { MissedHandoffOutcome } from "@/components/handoff/MissedHandoffOutcome";
import {
  dismissHandoffCompletionSuccess,
  presentHandoffCompletionSuccess,
  resetHandoffCompletionSuccessForTests,
} from "@/lib/handoff/handoff-completion-success";
import { resetHandoffTerminalEndedForTests } from "@/lib/handoff/handoff-terminal-ended";
import {
  LAST_ACTIVE_CLAIM_MAX_AGE_MS,
  readLastActiveClaim,
  rememberActiveClaim,
} from "@/lib/handoff/last-active-claim";
import { HANDOFF_COMPLETION_MAP_READY_FALLBACK_MS } from "@/lib/map/seeker-map-presentation";

const claimId = "11111111-1111-4111-8111-111111111111";
const userId = "seeker-1";

function App({ activeClaimId }: { activeClaimId: string | null }) {
  return (
    <>
      <HandoffCompletionSuccessController />
      <HandoffTerminalEndedController />
      <MissedHandoffOutcome
        role="seeker"
        userId={userId}
        activeClaimId={activeClaimId}
      />
    </>
  );
}

describe("MissedHandoffOutcome", () => {
  beforeEach(() => {
    localStorage.clear();
    maybeSingleMock.mockReset();
    eqMock.mockReset();
    resetHandoffCompletionSuccessForTests();
    resetHandoffTerminalEndedForTests();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows the debit when the claim completed without a Realtime event", async () => {
    maybeSingleMock.mockResolvedValue({ data: { status: "completed" } });
    const { rerender } = render(<App activeClaimId={claimId} />);
    expect(maybeSingleMock).not.toHaveBeenCalled();

    rerender(<App activeClaimId={null} />);

    expect(await screen.findByTestId("handoff-success-credit")).toHaveTextContent(
      "\u200E−1 קרדיט",
    );
    expect(eqMock).toHaveBeenCalledWith("id", claimId);
  });

  it("shows the outcome after the page was evicted and reopened", async () => {
    rememberActiveClaim("seeker", userId, claimId);
    maybeSingleMock.mockResolvedValue({
      data: { status: "cancelled", cancelled_by: "publisher" },
    });

    render(<App activeClaimId={null} />);

    expect(await screen.findByTestId("handoff-terminal-overlay")).toHaveAttribute(
      "data-kind",
      "publisher_cancelled",
    );
  });

  it("does not repeat an outcome the user has already seen", () => {
    rememberActiveClaim("seeker", userId, claimId);
    presentHandoffCompletionSuccess({ claimId, role: "seeker" });
    expect(readLastActiveClaim("seeker", userId)).toBe(claimId);

    dismissHandoffCompletionSuccess();

    render(<App activeClaimId={null} />);
    expect(maybeSingleMock).not.toHaveBeenCalled();
  });

  it("stays quiet and keeps the record while the claim is still active", async () => {
    rememberActiveClaim("seeker", userId, claimId);
    maybeSingleMock.mockResolvedValue({ data: { status: "active" } });

    render(<App activeClaimId={null} />);

    await waitFor(() => expect(maybeSingleMock).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByTestId("handoff-terminal-overlay")).toBeNull();
    expect(screen.queryByTestId("handoff-success-overlay")).toBeNull();
    expect(readLastActiveClaim("seeker", userId)).toBe(claimId);
  });

  it("ignores another account's claim and old claims", () => {
    rememberActiveClaim("seeker", "someone-else", claimId);
    render(<App activeClaimId={null} />);

    rememberActiveClaim("seeker", userId, claimId);
    const now = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(
      now + LAST_ACTIVE_CLAIM_MAX_AGE_MS + 1_000,
    );
    render(<App activeClaimId={null} />);

    expect(maybeSingleMock).not.toHaveBeenCalled();
  });

  it("holds the overlay until the user comes back from the navigation app", () => {
    vi.useFakeTimers();
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    render(<HandoffCompletionSuccessController />);
    act(() => {
      presentHandoffCompletionSuccess({ claimId, role: "seeker" });
    });

    act(() => {
      vi.advanceTimersByTime(HANDOFF_COMPLETION_MAP_READY_FALLBACK_MS * 10);
    });
    expect(screen.getByTestId("handoff-success-overlay")).toBeInTheDocument();

    visibility.mockReturnValue("visible");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId("handoff-success-overlay")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(HANDOFF_COMPLETION_MAP_READY_FALLBACK_MS);
    });
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.queryByTestId("handoff-success-overlay")).toBeNull();
  });
});
