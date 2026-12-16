import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

import { logHandoffLiveReceiver } from "@/lib/location/log-handoff-live-receiver";

const NATIVE = "native/handoff-background-location";

/** Every log call in the file, including its arguments. */
function logCalls(file: string, call: RegExp): string[] {
  const source = readFileSync(resolve(process.cwd(), file), "utf8");
  return [...source.matchAll(call)].map((match) =>
    source.slice(match.index, source.indexOf(");\n", match.index) + 1 || undefined),
  );
}

describe("coordinates stay out of logs", () => {
  it("in the live-location Edge Function", () => {
    const calls = logCalls(
      "supabase/functions/handoff-seeker-location/index.ts",
      /console\.\w+\(/g,
    );
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.join("\n")).not.toMatch(/\b(lat|lng|latitude|longitude)\b/i);
  });

  it("in the iOS tracker", () => {
    const source = readFileSync(
      resolve(
        process.cwd(),
        `${NATIVE}/ios/Sources/HandoffBackgroundLocationPlugin/HandoffBackgroundLocationPlugin.swift`,
      ),
      "utf8",
    );
    const prints = source.split("\n").filter((line) => line.includes("print("));
    expect(prints.length).toBeGreaterThan(0);
    expect(prints.join("\n")).not.toMatch(/coordinate|latitude|longitude/i);
  });

  it("in the publisher receiver", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    logHandoffLiveReceiver("marker", { lat: 32.08, longitude: 34.78, sequence: 3 });
    expect(info).toHaveBeenCalledWith(
      "[switch-it:handoff-live-receiver] marker sequence=3",
    );
    info.mockRestore();
  });
});
