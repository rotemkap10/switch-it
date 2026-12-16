import { describe, expect, it } from "vitest";

import { scrubText } from "@/lib/monitoring/scrub";

describe("scrubText", () => {
  it.each([
    [
      "Failed https://app.example/_next/static/chunk.js?token=secret-value",
      "Failed https://app.example/_next/static/chunk.js",
    ],
    ["at 32.085312,-34.781812", "at [number],[number]"],
    ["plate 12-345-67 or 1234567 or 12345678", "plate [number] or [number] or [number]"],
    ["user dana@example.co.il failed", "user [email] failed"],
    ["bearer eyJhbGciOi.eyJzdWIi.c2ln-x", "bearer [token]"],
  ])("removes personal data from %s", (input, expected) => {
    expect(scrubText(input)).toBe(expected);
  });

  it("keeps what is needed to debug", () => {
    const text = "Cannot read properties of null at map.js:412:18 (HTTP 502, v16.2.12)";
    expect(scrubText(text)).toBe(text);
    expect(scrubText("abc".repeat(400))).toHaveLength(500);
  });
});
