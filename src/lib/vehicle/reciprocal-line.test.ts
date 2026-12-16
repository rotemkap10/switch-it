import { describe, expect, it } from "vitest";

import { formatOwnVehicleReciprocalLine } from "@/lib/vehicle/reciprocal-line";
import type { HandoffVehicle } from "@/lib/vehicle/handoff-vehicle";

const complete: HandoffVehicle = {
  licensePlateMasked: "12-345-**",
  make: "Hyundai",
  model: "Tucson",
  color: "white",
  type: "suv",
};

describe("formatOwnVehicleReciprocalLine", () => {
  it("builds the reciprocal recognition line with a masked plate", () => {
    expect(formatOwnVehicleReciprocalLine(complete)).toBe(
      "הנהג מחפש את הרכב שלכם: Hyundai Tucson, צבע לבן, מספר רכב \u206612-345-**\u2069.",
    );
  });

  it("returns null for incomplete vehicles", () => {
    expect(
      formatOwnVehicleReciprocalLine({
        ...complete,
        make: null,
      }),
    ).toBeNull();
  });
});
