import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(__dirname, "20261215140000_account_deletion.sql"),
  "utf8",
);

function anonymizeBody(): string {
  const start = sql.indexOf("create or replace function public.anonymize_account");
  return sql.slice(start, sql.indexOf("$$;", start));
}

describe("20261215140000 account deletion", () => {
  it("lets the profile outlive its auth user as a tombstone", () => {
    expect(sql).toContain("add column if not exists deleted_at timestamptz");
    expect(sql).toContain("drop constraint if exists profiles_id_fkey");
  });

  it("blocks writes to a deleted profile from a token issued before deletion", () => {
    expect(sql).toContain("as restrictive");
    expect(sql).toContain("using (deleted_at is null)");
  });

  it("lets only the service role anonymize an account", () => {
    expect(sql).toContain(
      "revoke all on function public.anonymize_account(uuid) from public, anon, authenticated",
    );
    expect(sql).toContain(
      "grant execute on function public.anonymize_account(uuid) to service_role",
    );
    expect(sql).toContain(
      "revoke all on table public.released_vehicle_plates from authenticated",
    );
  });

  it("refuses while a listing or claim is open", () => {
    const body = anonymizeBody();
    expect(body).toContain("raise exception 'ACCOUNT_HAS_OPEN_HANDOFF'");
    expect(body).toContain("spots.status in ('available', 'claimed')");
    expect(body).toContain("claims.status = 'active'");
  });

  it("clears personal data but keeps handoff and credit records", () => {
    const body = anonymizeBody();
    for (const column of [
      "license_plate = null",
      "vehicle_make = null",
      "plate_verified_at = null",
      "address = null",
    ]) {
      expect(body).toContain(column);
    }
    expect(body).toContain("delete from public.push_devices");
    expect(body).not.toContain("delete from public.claims");
    expect(body).not.toContain("delete from public.credit_transactions");
  });

  it("holds a deleted account's verified plate for 30 days", () => {
    expect(anonymizeBody()).toContain("insert into public.released_vehicle_plates");
    const save = sql.slice(sql.indexOf("create or replace function public.save_verified_vehicle"));
    expect(save).toContain("from public.released_vehicle_plates as released");
    expect(save).toContain("released.released_at > pg_catalog.now() - interval '30 days'");
  });
});
