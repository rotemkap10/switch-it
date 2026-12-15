"use server";

import { requireUser } from "@/lib/auth/require-user";
import {
  registryPrefill,
  type RegistryPrefill,
} from "@/lib/vehicle/registry-prefill";
import {
  lookupRegistryVehicle,
  normalizeRegistryPlate,
} from "../../supabase/functions/_shared/vehicle-registry";

export type VehicleRegistryLookupResult =
  | { status: "found"; prefill: RegistryPrefill }
  | { status: "not_found" }
  | { status: "unavailable" }
  | { status: "invalid" };

/**
 * Prefill for the vehicle form. Not a verification: saving still goes through
 * verify-vehicle. Never returns the chassis number.
 */
export async function lookupVehicleRegistry(
  plate: string,
): Promise<VehicleRegistryLookupResult> {
  await requireUser();

  const digits = normalizeRegistryPlate(plate);
  if (!digits) {
    return { status: "invalid" };
  }

  const lookup = await lookupRegistryVehicle(digits, { timeoutMs: 5_000 });
  if (lookup.status !== "found") {
    return { status: lookup.status };
  }
  return { status: "found", prefill: registryPrefill(lookup.vehicle) };
}
