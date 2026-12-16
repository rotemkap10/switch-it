import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/pwa/OfflineRetryButton", () => ({
  OfflineRetryButton: () => (
    <button type="button">לנסות שוב</button>
  ),
}));

import OfflinePage from "@/app/offline/page";

describe("OfflinePage", () => {
  it("shows friendly offline copy and retry action", () => {
    render(<OfflinePage />);

    expect(
      screen.getByRole("heading", { name: "אין חיבור לאינטרנט" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("התחברו לרשת כדי להמשיך לחפש או לשתף חניה."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("צריך חיבור כדי לקבל עדכוני חניה בזמן אמת."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "לנסות שוב" })).toBeInTheDocument();
  });
});
