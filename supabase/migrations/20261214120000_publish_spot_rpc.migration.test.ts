import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  INITIAL_HANDOFF_WINDOW_MINUTES,
  LEAVE_DELAY_MAX_MINUTES,
  LEAVE_DELAY_MIN_MINUTES,
} from "@/lib/spots/constants";

const migrationSql = readFileSync(
  resolve(__dirname, "20261214120000_publish_spot_rpc.sql"),
  "utf8",
);

describe("20261214120000 publish_spot RPC", () => {
  it("removes direct client writes to parking_spots", () => {
    expect(migrationSql).toContain(
      "revoke insert, update on table public.parking_spots from authenticated",
    );
    expect(migrationSql).toContain(
      "drop policy if exists parking_spots_insert_own",
    );
    expect(migrationSql).toContain(
      "drop policy if exists parking_spots_update_own_available",
    );
  });

  it("takes a delay, never client timestamps or an owner id", () => {
    const signature = migrationSql.slice(
      migrationSql.indexOf("function public.publish_spot("),
      migrationSql.indexOf("returns table"),
    );
    expect(signature).toContain("p_available_in_minutes integer");
    expect(signature).not.toContain("timestamptz");
    expect(signature).not.toContain("owner");
    expect(migrationSql).toContain("v_uid := auth.uid()");
  });

  it("keeps SQL timing limits aligned with the client constants", () => {
    expect(migrationSql).toContain(
      `p_available_in_minutes < ${LEAVE_DELAY_MIN_MINUTES}`,
    );
    expect(migrationSql).toContain(
      `p_available_in_minutes > ${LEAVE_DELAY_MAX_MINUTES}`,
    );
    expect(migrationSql).toContain(
      `interval '${INITIAL_HANDOFF_WINDOW_MINUTES} minutes'`,
    );
  });

  it("is executable by authenticated users only", () => {
    expect(migrationSql).toMatch(
      /revoke all on function public\.publish_spot\([^)]*\) from anon/,
    );
    expect(migrationSql).toMatch(
      /grant execute on function public\.publish_spot\([^)]*\) to authenticated/,
    );
  });
});
