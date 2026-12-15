import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const sql = readFileSync(
  resolve(__dirname, "20261215120000_vehicle_registry_verification.sql"),
  "utf8",
);

describe("20261215120000 vehicle registry verification", () => {
  it("stops clients from writing the plate or its verification", () => {
    const grant = sql.slice(
      sql.indexOf("grant update ("),
      sql.indexOf(") on table public.profiles to authenticated"),
    );
    expect(sql).toContain("revoke update on table public.profiles from authenticated");
    expect(grant).toContain("vehicle_make");
    expect(grant).not.toContain("license_plate");
    expect(grant).not.toContain("plate_verified_at");
    expect(grant).not.toContain("plate_shared_allowed");
  });

  it("keeps one verified account per plate unless an operator allows sharing", () => {
    expect(sql).toContain("create unique index if not exists profiles_verified_plate_unique");
    expect(sql).toContain(
      "where plate_verified_at is not null and not plate_shared_allowed",
    );
    expect(sql).toContain("raise exception 'PLATE_TAKEN'");
  });

  it("lets only the service role verify, save, and log attempts", () => {
    for (const fn of [
      "vehicle_verification_allowed(uuid)",
      "record_vehicle_verification_attempt(uuid, boolean)",
      "save_verified_vehicle(uuid, text, text, text, integer, text, text)",
    ]) {
      expect(sql).toContain(
        `revoke all on function public.${fn} from public, anon, authenticated`,
      );
      expect(sql).toContain(`grant execute on function public.${fn} to service_role`);
    }
    expect(sql).toContain(
      "revoke all on table public.vehicle_verification_attempts from authenticated",
    );
  });

  it("caps failed checks at 5 an hour", () => {
    expect(sql).toContain("select count(*) < 5");
    expect(sql).toContain("interval '1 hour'");
  });

  it("refuses publish and claim without a verified vehicle", () => {
    expect(sql).toContain("raise exception 'VEHICLE_NOT_VERIFIED'");
    expect(sql).toContain("before insert on public.parking_spots");
    expect(sql).toContain("before insert on public.claims");
  });
});
