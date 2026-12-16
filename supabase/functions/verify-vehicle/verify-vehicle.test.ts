import { describe, expect, it, vi } from "vitest";

import { VEHICLE_COLORS as APP_COLORS } from "@/lib/vehicle/colors";
import { VEHICLE_TYPES as APP_TYPES } from "@/lib/vehicle/types";
import { MIN_VEHICLE_YEAR as APP_MIN_YEAR } from "@/lib/vehicle/years";

import {
  lookupRegistryVehicle,
  normalizeVinSuffix,
  parseRegistryResponse,
  registryLookupUrl,
  vinSuffixMatches,
  type RegistryLookup,
} from "../_shared/vehicle-registry";
import {
  handleVerifyVehicle,
  MIN_VEHICLE_YEAR,
  VEHICLE_COLORS,
  VEHICLE_TYPES,
  type VerifyVehicleDeps,
} from "../_shared/verify-vehicle-handler";

const RECORD = {
  mispar_rechev: 6114911,
  tozeret_nm: "פורד בלגיה",
  kinuy_mishari: "GALAXY",
  shnat_yitzur: 2013,
  tzeva_rechev: "אפור כהה",
  misgeret: "WF0MXXGBWMDA55458",
};

const FOUND: RegistryLookup = parseRegistryResponse("6114911", {
  success: true,
  result: { records: [RECORD] },
});

const BODY = {
  license_plate: "61-149-11",
  vin_suffix: "5458",
  vehicle_make: "Ford",
  vehicle_model: "Galaxy",
  vehicle_year: 2013,
  vehicle_color: "gray",
  vehicle_type: "van",
};

function request(body: unknown, auth = "Bearer token") {
  return new Request("https://example.test/verify-vehicle", {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function deps(overrides: Partial<VerifyVehicleDeps> = {}) {
  return {
    getUserId: vi.fn(async () => "user-1"),
    verificationAllowed: vi.fn(async () => true),
    recordAttempt: vi.fn(async () => {}),
    lookup: vi.fn(async () => FOUND),
    saveVehicle: vi.fn(async () => ({ ok: true as const })),
    now: () => new Date("2026-12-15T12:00:00Z"),
    ...overrides,
  } satisfies VerifyVehicleDeps;
}

async function call(d: VerifyVehicleDeps, body: unknown = BODY) {
  const response = await handleVerifyVehicle(request(body), d);
  return { status: response.status, body: await response.json() };
}

describe("vehicle registry", () => {
  it("asks for one plate with only the fields it needs", () => {
    const url = new URL(registryLookupUrl("6114911"));
    expect(url.origin).toBe("https://data.gov.il");
    expect(JSON.parse(url.searchParams.get("filters")!)).toEqual({
      mispar_rechev: 6114911,
    });
    expect(url.searchParams.get("fields")).toContain("misgeret");
    expect(url.searchParams.get("limit")).toBe("1");
  });

  it("parses a found vehicle", () => {
    expect(FOUND).toEqual({
      status: "found",
      vehicle: {
        plate: "6114911",
        manufacturer: "פורד בלגיה",
        model: "GALAXY",
        year: 2013,
        color: "אפור כהה",
        vin: "WF0MXXGBWMDA55458",
      },
    });
  });

  it("tells not found from unavailable", () => {
    expect(
      parseRegistryResponse("1234567", { success: true, result: { records: [] } }),
    ).toEqual({ status: "not_found" });
    expect(parseRegistryResponse("1234567", { success: false })).toEqual({
      status: "unavailable",
    });
    expect(parseRegistryResponse("1234567", "<html>")).toEqual({
      status: "unavailable",
    });
  });

  it("reports the registry as unavailable on network errors and timeouts", async () => {
    const failing = vi.fn(async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    await expect(
      lookupRegistryVehicle("1234567", { fetchImpl: failing }),
    ).resolves.toEqual({ status: "unavailable" });

    const hanging = vi.fn(
      (_url: unknown, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("abort")));
        }),
    ) as unknown as typeof fetch;
    await expect(
      lookupRegistryVehicle("1234567", { fetchImpl: hanging, timeoutMs: 5 }),
    ).resolves.toEqual({ status: "unavailable" });
  });

  it("compares the last four VIN characters, ignoring case and separators", () => {
    expect(normalizeVinSuffix(" da-55458 ".slice(-5))).toBe("5458");
    expect(normalizeVinSuffix("5a4b")).toBe("5A4B");
    expect(normalizeVinSuffix("545")).toBeNull();
    expect(vinSuffixMatches("WF0MXXGBWMDA55458", "5458")).toBe(true);
    expect(vinSuffixMatches("WF0MXXGBWMDA55458", "5459")).toBe(false);
    expect(vinSuffixMatches(null, "5458")).toBe(false);
  });

  it("keeps the function's vehicle lists in step with the app", () => {
    expect([...VEHICLE_COLORS]).toEqual([...APP_COLORS]);
    expect([...VEHICLE_TYPES]).toEqual([...APP_TYPES]);
    expect(MIN_VEHICLE_YEAR).toBe(APP_MIN_YEAR);
  });
});

describe("verify-vehicle", () => {
  it("saves the vehicle when the plate and VIN match", async () => {
    const d = deps();
    await expect(call(d)).resolves.toEqual({ status: 200, body: { ok: true } });
    expect(d.lookup).toHaveBeenCalledWith("6114911");
    expect(d.saveVehicle).toHaveBeenCalledWith("user-1", {
      license_plate: "6114911",
      vehicle_make: "Ford",
      vehicle_model: "Galaxy",
      vehicle_year: 2013,
      vehicle_color: "gray",
      vehicle_type: "van",
    });
    expect(d.recordAttempt).toHaveBeenCalledWith("user-1", true);
  });

  it("requires a signed-in caller", async () => {
    const d = deps({ getUserId: vi.fn(async () => null) });
    expect((await call(d)).status).toBe(401);
    const noHeader = await handleVerifyVehicle(request(BODY, ""), deps());
    expect(noHeader.status).toBe(401);
  });

  it("rejects a malformed body without looking anything up", async () => {
    const d = deps();
    for (const body of [
      { ...BODY, vin_suffix: "12" },
      { ...BODY, license_plate: "12" },
      { ...BODY, vehicle_color: "purple" },
      { ...BODY, vehicle_year: 1980 },
    ]) {
      expect((await call(d, body)).status).toBe(400);
    }
    expect(d.lookup).not.toHaveBeenCalled();
  });

  it("counts an unknown plate or a wrong VIN as a failed attempt", async () => {
    const notFound = deps({
      lookup: vi.fn(async () => ({ status: "not_found" as const })),
    });
    expect(await call(notFound)).toEqual({
      status: 422,
      body: { error: "PLATE_NOT_FOUND" },
    });
    expect(notFound.recordAttempt).toHaveBeenCalledWith("user-1", false);

    const wrongVin = deps();
    expect(await call(wrongVin, { ...BODY, vin_suffix: "0000" })).toEqual({
      status: 422,
      body: { error: "VIN_MISMATCH" },
    });
    expect(wrongVin.recordAttempt).toHaveBeenCalledWith("user-1", false);
    expect(wrongVin.saveVehicle).not.toHaveBeenCalled();
  });

  it("stops after too many failures, before asking the registry", async () => {
    const d = deps({ verificationAllowed: vi.fn(async () => false) });
    expect(await call(d)).toEqual({
      status: 429,
      body: { error: "VERIFY_RATE_LIMITED" },
    });
    expect(d.lookup).not.toHaveBeenCalled();
  });

  it("does not count a registry outage against the user", async () => {
    const d = deps({
      lookup: vi.fn(async () => ({ status: "unavailable" as const })),
    });
    expect(await call(d)).toEqual({
      status: 503,
      body: { error: "REGISTRY_UNAVAILABLE" },
    });
    expect(d.recordAttempt).not.toHaveBeenCalled();
  });

  it("reports a plate another account already verified", async () => {
    const d = deps({
      saveVehicle: vi.fn(async () => ({ ok: false as const, code: "PLATE_TAKEN" as const })),
    });
    expect(await call(d)).toEqual({ status: 409, body: { error: "PLATE_TAKEN" } });
  });
});
