import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(__dirname, "20261215231441_revoke_trigger_function_execute.sql"),
  "utf8",
);

describe("20261215231441 revoke trigger function execute", () => {
  it.each([
    "delete_claim_live_location_on_terminal",
    "dispatch_handoff_push_event",
    "enqueue_push_on_claim_change",
    "enqueue_push_on_spot_change",
  ])("revokes direct calls to %s", (name) => {
    expect(sql).toContain(
      `revoke execute on function public.${name}() from public, anon, authenticated;`,
    );
  });

  it("only touches rls_auto_enable when it exists", () => {
    expect(sql).toContain("to_regprocedure('public.rls_auto_enable()') is not null");
  });

  it("does not grant anything", () => {
    expect(sql).not.toMatch(/^\s*grant\b/im);
  });
});
