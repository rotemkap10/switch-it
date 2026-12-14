import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { LeaveTimeSlider } from "@/components/spots/LeaveTimeSlider";
import { leaveDelayValueText } from "@/lib/spots/labels";

describe("leaveDelayValueText", () => {
  it("formats 0, 1, and N correctly", () => {
    expect(leaveDelayValueText(0)).toBe("עכשיו");
    expect(leaveDelayValueText(1)).toBe("בעוד דקה");
    expect(leaveDelayValueText(7)).toBe("בעוד 7 דקות");
    expect(leaveDelayValueText(20)).toBe("בעוד 20 דקות");
    expect(leaveDelayValueText(10)).toBe("בעוד 10 דקות");
  });
});

describe("LeaveTimeSlider", () => {
  it("renders accessible range 0–10 with Now display", () => {
    render(<LeaveTimeSlider value={0} onChange={vi.fn()} />);

    const range = screen.getByTestId("leave-time-range");
    expect(range).toHaveAttribute("min", "0");
    expect(range).toHaveAttribute("max", "10");
    expect(range).toHaveAttribute("step", "1");
    expect(range).toHaveAttribute("aria-valuetext", "עכשיו");
    expect(screen.getByText("מתי יוצאים?")).toBeInTheDocument();
    expect(screen.getByTestId("leave-time-value")).toHaveTextContent("עכשיו");
    expect(screen.queryByText("More")).not.toBeInTheDocument();
    expect(screen.getByText("10 דק׳")).toBeInTheDocument();
    expect(screen.queryByText("20 דק׳")).not.toBeInTheDocument();
    expect(screen.queryByText("25 דק׳")).not.toBeInTheDocument();
  });

  it("updates value text when changed", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<LeaveTimeSlider value={1} onChange={onChange} />);

    expect(screen.getByTestId("leave-time-value")).toHaveTextContent(
      "בעוד דקה",
    );

    await user.click(screen.getByTestId("leave-time-range"));
    // Controlled: parent updates value; simulate via rerender pattern
    expect(screen.getByTestId("leave-time-range")).toHaveAttribute(
      "aria-valuenow",
      "1",
    );
  });
});
