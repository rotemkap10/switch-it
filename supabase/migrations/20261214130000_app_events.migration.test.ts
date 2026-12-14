import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const sql = readFileSync(resolve(__dirname, "20261214130000_app_events.sql"), "utf8");

describe("20261214130000 app_events", () => {
  it("gives clients no direct access to the table", () => {
    expect(sql).toContain("enable row level security");
    expect(sql).toContain(
      "revoke all on table public.app_events from public, anon, authenticated",
    );
    expect(sql).not.toMatch(/create policy/i);
  });

  it("takes the user from the session and limits volume and retention", () => {
    expect(sql).not.toMatch(/p_user_id/);
    expect(sql).toContain(">= 100");
    expect(sql).toContain("interval '30 days'");
  });
});
