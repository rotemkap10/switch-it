import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { PLATE_VERIFICATION_MAX_ATTEMPTS } from "@/lib/handoff/plate-verification";

const sql = readFileSync(
  resolve(__dirname, "20261215130000_handoff_integrity.sql"),
  "utf8",
);

const completeClaim = sql.slice(sql.indexOf("create function public.complete_claim("));

describe("20261215130000 handoff integrity", () => {
  it("returns wrong digits as a result so the attempt count is kept", () => {
    const wrongDigits = completeClaim.slice(
      completeClaim.indexOf("v_next_attempt_count := v_secret.attempt_count + 1"),
      completeClaim.indexOf("perform profiles.id"),
    );
    expect(wrongDigits).toContain("update public.claim_handoff_secrets");
    expect(wrongDigits).toContain("'invalid_digits'");
    expect(wrongDigits).toContain("'locked'");
    expect(wrongDigits).not.toContain("raise exception");
    expect(completeClaim).toContain(
      `v_max_attempts integer := ${PLATE_VERIFICATION_MAX_ATTEMPTS}`,
    );
  });

  it("never reports credits for a result that did not complete", () => {
    expect(completeClaim).toMatch(
      /v_claim\.spot_id,\s+null::integer,\s+false,\s+case/,
    );
  });

  it("checks the seeker is at the spot before the digits", () => {
    const proximity = completeClaim.indexOf("raise exception 'SEEKER_NOT_NEARBY'");
    const digits = completeClaim.indexOf("v_expected_suffix := right(");
    expect(proximity).toBeGreaterThan(0);
    expect(proximity).toBeLessThan(digits);
    expect(completeClaim).toContain("raise exception 'SEEKER_LOCATION_UNKNOWN'");
    expect(completeClaim).toContain("c_seeker_near_spot_m constant double precision := 200");
    expect(completeClaim).toContain("interval '3 minutes'");
  });

  it("limits the same two accounts to one handoff a week, both ways", () => {
    expect(sql).toContain("raise exception 'PAIR_LIMIT_REACHED'");
    expect(sql).toContain("interval '7 days'");
    expect(sql).toContain(
      "(claims.seeker_id = v_owner_id and spots.owner_id = new.seeker_id)",
    );
  });

  it("recreates complete_claim with the same grants", () => {
    expect(sql).toContain("drop function if exists public.complete_claim(uuid, text)");
    expect(sql).toContain(
      "grant execute on function public.complete_claim(uuid, text) to authenticated",
    );
    expect(sql).toContain(
      "revoke all on function public.complete_claim(uuid, text) from anon",
    );
  });
});
