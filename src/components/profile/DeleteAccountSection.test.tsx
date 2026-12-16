import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { deleteAccountMock } = vi.hoisted(() => ({ deleteAccountMock: vi.fn() }));

vi.mock("@/actions/account", () => ({ deleteAccount: deleteAccountMock }));

import { DeleteAccountSection } from "./DeleteAccountSection";

describe("DeleteAccountSection", () => {
  beforeEach(() => {
    deleteAccountMock.mockReset();
  });

  it("asks for confirmation before deleting", () => {
    render(<DeleteAccountSection />);
    expect(screen.queryByTestId("delete-account-submit")).toBeNull();

    fireEvent.click(screen.getByTestId("delete-account-open"));

    expect(screen.getByText("למחוק את החשבון?")).toBeTruthy();
    expect(screen.getByText("אי אפשר לבטל את המחיקה.")).toBeTruthy();
    expect(deleteAccountMock).not.toHaveBeenCalled();
  });

  it("goes back without deleting on cancel", () => {
    render(<DeleteAccountSection />);
    fireEvent.click(screen.getByTestId("delete-account-open"));
    fireEvent.click(screen.getByRole("button", { name: "ביטול" }));

    expect(screen.getByTestId("delete-account-open")).toBeTruthy();
    expect(deleteAccountMock).not.toHaveBeenCalled();
  });

  it("shows the server's reason when deletion is refused", async () => {
    deleteAccountMock.mockResolvedValue({
      errorCode: "ACCOUNT_HAS_OPEN_HANDOFF",
      error: "יש לכם חניה פתוחה או מסירה פעילה.",
    });
    render(<DeleteAccountSection />);
    fireEvent.click(screen.getByTestId("delete-account-open"));
    fireEvent.click(screen.getByTestId("delete-account-submit"));

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "יש לכם חניה פתוחה",
      ),
    );
    expect(deleteAccountMock).toHaveBeenCalledTimes(1);
  });
});
