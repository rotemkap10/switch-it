import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const completeClaimMock = vi.hoisted(() => vi.fn());
const cancelClaimMock = vi.hoisted(() => vi.fn());

vi.mock("@/actions/claims", () => ({
  completeClaim: completeClaimMock,
  cancelClaim: cancelClaimMock,
}));

import { FeedbackShell } from "@/components/feedback/FeedbackShell";
import { CancelClaimButton } from "@/components/map/CancelClaimButton";
import { CompleteHandoffForm } from "@/components/map/CompleteHandoffForm";

const claimId = "11111111-1111-4111-8111-111111111111";

describe("claim action confirmations", () => {
  it("shows plate-digit verification without revealing expected digits", async () => {
    render(<FeedbackShell><CompleteHandoffForm claimId={claimId} /></FeedbackShell>);

    expect(screen.getByText("אימות הרכב שהגיע")).toBeInTheDocument();
    expect(screen.queryByText("Handoff code")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "אישור המסירה" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Complete the handoff")).not.toBeInTheDocument();
    expect(screen.queryByText(/^\d{5}$/)).not.toBeInTheDocument();
    expect(screen.queryByText("67")).not.toBeInTheDocument();

    const form = screen.getByTestId("complete-handoff-form");
    expect(form.querySelector('input[name="claim_id"]')).toHaveValue(claimId);
  });

  it("opens a reason sheet before releasing and does not submit until confirmed", async () => {
    const user = userEvent.setup();
    cancelClaimMock.mockResolvedValue({ success: true });

    render(<FeedbackShell><CancelClaimButton claimId={claimId} /></FeedbackShell>);

    const release = screen.getByTestId("cancel-claim-trigger");
    expect(release).toHaveTextContent("ויתור על החניה");
    expect(screen.queryByTestId("cancel-claim-confirm")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "ויתור על החניה" }));

    const dialog = await screen.findByTestId("cancel-claim-confirm");
    expect(dialog).toHaveAttribute("role", "dialog");
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(
      screen.getByRole("heading", { name: "למה מוותרים על החניה?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "מצאתי חניה אחרת" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "לא אספיק להגיע" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "רחוק מדי" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "סיבה אחרת" })).toBeInTheDocument();
    expect(
      screen.queryByRole("radio", { name: "מישהו אחר תפס את החניה" }),
    ).not.toBeInTheDocument();

    const confirm = within(dialog).getByRole("button", { name: "ויתור על החניה" });
    expect(confirm).toBeDisabled();
    expect(dialog.querySelector('input[name="claim_id"]')).toHaveValue(claimId);
    expect(cancelClaimMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("radio", { name: "רחוק מדי" }));
    expect(within(dialog).getByRole("button", { name: "ויתור על החניה" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "להמשיך במסירה" }));
    expect(screen.queryByTestId("cancel-claim-confirm")).not.toBeInTheDocument();
    expect(cancelClaimMock).not.toHaveBeenCalled();
  });

  it("renders Confirm handoff as a prominent framed primary action", () => {
    render(
      <FeedbackShell>
        <CompleteHandoffForm claimId={claimId} />
      </FeedbackShell>,
    );

    const complete = screen.getByTestId("complete-handoff-submit");
    expect(complete.className).toContain("border-accent");
    expect(complete.className).toContain("border-2");
    expect(complete.className).toContain("min-h-[var(--app-tap-min)]");
  });
});
