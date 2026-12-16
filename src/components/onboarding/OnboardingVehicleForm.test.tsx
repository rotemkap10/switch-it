import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/actions/onboarding", () => ({
  completeVehicleOnboarding: vi.fn(),
}));

import { FeedbackShell } from "@/components/feedback/FeedbackShell";
import { OnboardingVehicleForm } from "@/components/onboarding/OnboardingVehicleForm";

const emptyVehicle = {
  license_plate: null,
  vehicle_make: null,
  vehicle_model: null,
  vehicle_color: null,
  vehicle_type: null,
};

describe("OnboardingVehicleForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders step-two fields with a hero illustration and no skip action", () => {
    render(
      <FeedbackShell>
        <OnboardingVehicleForm initialVehicle={emptyVehicle} />
      </FeedbackShell>,
    );

    expect(screen.getByTestId("onboarding-vehicle-form")).toHaveClass(
      "onboarding-vehicle-form",
    );
    expect(screen.getByTestId("vehicle-illustration-placeholder")).toBeInTheDocument();
    expect(screen.queryByText("Add a photo of your car")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add photo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change photo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove photo" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("vehicle-photo-controls")).not.toBeInTheDocument();
    expect(screen.getByText("מתחילים לחפש חניה")).toBeInTheDocument();
    expect(screen.getByLabelText("יצרן")).toHaveClass("app-form-control");
    expect(screen.getByLabelText("יצרן")).toHaveAttribute("role", "combobox");
    expect(screen.getByLabelText("יצרן")).toHaveAttribute(
      "placeholder",
      "בחירת יצרן",
    );
    expect(screen.queryByLabelText("Vehicle type")).not.toBeInTheDocument();
    expect(screen.getByLabelText("דגם")).toBeDisabled();
    expect(screen.getByLabelText("דגם")).toHaveAttribute(
      "placeholder",
      "קודם בוחרים יצרן",
    );
    expect(
      screen.getByRole("button", { name: "היצרן לא ברשימה?" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("שנת הרכב")).toHaveClass("app-form-control");
    expect(screen.getByLabelText("מספר רכב")).toHaveAttribute(
      "inputmode",
      "numeric",
    );
    expect(screen.getByLabelText("מספר רכב")).toHaveAttribute(
      "placeholder",
      "12-345-67",
    );
    expect(screen.getByLabelText("מספר רכב")).toHaveClass("app-form-control");
    expect(screen.queryByRole("link", { name: /skip/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Save vehicle/i)).not.toBeInTheDocument();
  });

  it("opens manufacturer options on focus using the shared combobox", async () => {
    const user = userEvent.setup();
    render(
      <FeedbackShell>
        <OnboardingVehicleForm initialVehicle={emptyVehicle} />
      </FeedbackShell>,
    );

    await user.click(screen.getByLabelText("יצרן"));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Toyota" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Hyundai" })).toBeInTheDocument();
  });
});
