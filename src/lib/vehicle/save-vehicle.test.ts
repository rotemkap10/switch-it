import { describe, expect, it, vi } from "vitest";

import type { VehicleProfile } from "@/lib/validations/vehicle";
import { saveVehicle, VERIFY_VEHICLE_FUNCTION } from "@/lib/vehicle/save-vehicle";

const VEHICLE: VehicleProfile = {
  license_plate: "6114911",
  vehicle_make: "Ford",
  vehicle_model: "Galaxy",
  vehicle_year: 2013,
  vehicle_color: "gray",
  vehicle_type: "van",
};

function supabaseWith(options: {
  current: { license_plate: string | null; plate_verified_at: string | null } | null;
  invokeError?: unknown;
}) {
  const update = vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) }));
  const invoke = vi.fn(async () => ({
    data: options.invokeError ? null : { ok: true },
    error: options.invokeError ?? null,
  }));
  const supabase = {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({ data: options.current, error: null })),
        })),
      })),
      update,
    })),
    functions: { invoke },
  };
  return { supabase, update, invoke };
}

function httpError(body: unknown) {
  return { context: new Response(JSON.stringify(body), { status: 422 }) };
}

describe("saveVehicle", () => {
  it("updates only the details when the plate is already verified", async () => {
    const { supabase, update, invoke } = supabaseWith({
      current: { license_plate: "6114911", plate_verified_at: "2026-12-15T10:00:00Z" },
    });

    const result = await saveVehicle(supabase as never, "user-1", VEHICLE, "");

    expect(result).toEqual({ ok: true });
    expect(invoke).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      expect.not.objectContaining({ license_plate: expect.anything() }),
    );
  });

  it("requires the VIN suffix for a new or unverified plate", async () => {
    const { supabase, invoke } = supabaseWith({
      current: { license_plate: "6114911", plate_verified_at: null },
    });

    const result = await saveVehicle(supabase as never, "user-1", VEHICLE, "54");

    expect(result).toMatchObject({ ok: false, errorCode: "VIN_REQUIRED" });
    expect(result.ok ? null : result.fieldErrors?.vin_suffix?.[0]).toContain("מספר השלדה");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("sends the vehicle and VIN suffix to verify-vehicle", async () => {
    const { supabase, invoke } = supabaseWith({ current: null });

    await expect(
      saveVehicle(supabase as never, "user-1", VEHICLE, " a5-58 "),
    ).resolves.toEqual({ ok: true });
    expect(invoke).toHaveBeenCalledWith(VERIFY_VEHICLE_FUNCTION, {
      body: { ...VEHICLE, vin_suffix: "A558" },
    });
  });

  it("shows plate and VIN problems next to their fields", async () => {
    for (const [code, field] of [
      ["VIN_MISMATCH", "vin_suffix"],
      ["PLATE_NOT_FOUND", "license_plate"],
      ["PLATE_TAKEN", "license_plate"],
    ] as const) {
      const { supabase } = supabaseWith({
        current: null,
        invokeError: httpError({ error: code }),
      });
      const result = await saveVehicle(supabase as never, "user-1", VEHICLE, "5458");
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errorCode).toBe(code);
        expect(result.fieldErrors?.[field]?.[0]).toBeTruthy();
      }
    }
  });

  it("toasts registry outages and the attempt limit", async () => {
    for (const code of ["REGISTRY_UNAVAILABLE", "VERIFY_RATE_LIMITED"]) {
      const { supabase } = supabaseWith({
        current: null,
        invokeError: httpError({ error: code }),
      });
      const result = await saveVehicle(supabase as never, "user-1", VEHICLE, "5458");
      expect(result).toMatchObject({ ok: false, errorCode: code });
      expect(result.ok ? null : result.error).toBeTruthy();
    }
  });
});
