import { describe, expect, it } from "vitest";

import {
  invalidPlateDigitsMessage,
  parseAttemptsRemaining,
  PLATE_VERIFICATION_LOCKED_MESSAGE,
} from "@/lib/handoff/plate-verification";

describe("plate verification copy", () => {
  it("reads remaining attempts from RPC detail without exposing digits", () => {
    expect(
      parseAttemptsRemaining({ details: "attempts_remaining=2" }),
    ).toBe(2);
    expect(invalidPlateDigitsMessage(2)).toBe(
      "הספרות לא מתאימות. נותרו 2 ניסיונות.",
    );
    expect(invalidPlateDigitsMessage(1)).toBe(
      "הספרות לא מתאימות. נותר ניסיון אחד.",
    );
    expect(invalidPlateDigitsMessage(null)).toBe("הספרות לא מתאימות.");
    expect(invalidPlateDigitsMessage(2)).not.toMatch(/\d{2}$/);
    expect(PLATE_VERIFICATION_LOCKED_MESSAGE).toBe(
      "יותר מדי ניסיונות שגויים. נסו שוב בעוד רגע.",
    );
    expect(PLATE_VERIFICATION_LOCKED_MESSAGE).not.toMatch(/\d{2}/);
  });
});
