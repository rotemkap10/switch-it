import type { SupabaseClient } from "@supabase/supabase-js";

import {
  APP_ERROR_MESSAGES,
  GENERIC_APP_ERROR,
  mapAppError,
  NETWORK_APP_ERROR,
} from "@/lib/feedback/error-map";
import type { VehicleProfile } from "@/lib/validations/vehicle";
import { normalizeVinSuffix } from "../../../supabase/functions/_shared/vehicle-registry";

export const VERIFY_VEHICLE_FUNCTION = "verify-vehicle";

export const VEHICLE_SELECT_WITH_VERIFICATION =
  "license_plate, vehicle_make, vehicle_model, vehicle_year, vehicle_color, vehicle_type, plate_verified_at";

export const VIN_SUFFIX_REQUIRED_MESSAGE =
  "הזינו את 4 התווים האחרונים של מספר השלדה, כפי שהם מופיעים ברישיון הרכב.";

const VERIFY_CODES = [
  "VERIFY_RATE_LIMITED",
  "PLATE_NOT_FOUND",
  "VIN_MISMATCH",
  "PLATE_TAKEN",
  "REGISTRY_UNAVAILABLE",
] as const;

type VerifyCode = (typeof VERIFY_CODES)[number];

/** Shown under a field instead of as a toast. */
const FIELD_FOR_CODE: Partial<Record<VerifyCode, "license_plate" | "vin_suffix">> = {
  PLATE_NOT_FOUND: "license_plate",
  PLATE_TAKEN: "license_plate",
  VIN_MISMATCH: "vin_suffix",
};

export type SaveVehicleResult =
  | { ok: true }
  | {
      ok: false;
      error?: string;
      errorCode: string;
      fieldErrors?: Record<string, string[]>;
    };

export async function readFunctionErrorCode(error: unknown): Promise<string | null> {
  const context = (error as { context?: unknown } | null)?.context;
  if (!context || typeof (context as Response).json !== "function") {
    return null;
  }
  try {
    const body = (await (context as Response).json()) as { error?: unknown };
    return typeof body.error === "string" ? body.error : null;
  } catch {
    return null;
  }
}

function verifyFailure(code: string): SaveVehicleResult {
  if ((VERIFY_CODES as readonly string[]).includes(code)) {
    const verifyCode = code as VerifyCode;
    const message = APP_ERROR_MESSAGES[verifyCode];
    const field = FIELD_FOR_CODE[verifyCode];
    return field
      ? { ok: false, errorCode: verifyCode, fieldErrors: { [field]: [message] } }
      : { ok: false, errorCode: verifyCode, error: message };
  }
  if (code === "unauthorized") {
    return {
      ok: false,
      errorCode: "NOT_AUTHENTICATED",
      error: APP_ERROR_MESSAGES.NOT_AUTHENTICATED,
    };
  }
  return { ok: false, errorCode: "UNKNOWN", error: GENERIC_APP_ERROR };
}

/**
 * Saves the vehicle. A plate that is new or not yet verified goes through the
 * verify-vehicle function (registry + VIN check); otherwise only the details
 * are updated, since clients cannot write license_plate.
 */
export async function saveVehicle(
  supabase: SupabaseClient,
  userId: string,
  vehicle: VehicleProfile,
  vinSuffixRaw: string,
): Promise<SaveVehicleResult> {
  const { data: current, error: currentError } = await supabase
    .from("profiles")
    .select("license_plate, plate_verified_at")
    .eq("id", userId)
    .maybeSingle();

  if (currentError) {
    const mapped = mapAppError(currentError, "לא הצלחנו לשמור את פרטי הרכב.");
    return { ok: false, error: mapped.message, errorCode: mapped.code };
  }

  const alreadyVerified =
    Boolean(current?.plate_verified_at) &&
    current?.license_plate === vehicle.license_plate;

  if (alreadyVerified) {
    const { error } = await supabase
      .from("profiles")
      .update({
        vehicle_make: vehicle.vehicle_make,
        vehicle_model: vehicle.vehicle_model,
        vehicle_year: vehicle.vehicle_year,
        vehicle_color: vehicle.vehicle_color,
        vehicle_type: vehicle.vehicle_type,
      })
      .eq("id", userId);
    if (error) {
      const mapped = mapAppError(error, "לא הצלחנו לשמור את פרטי הרכב.");
      return { ok: false, error: mapped.message, errorCode: mapped.code };
    }
    return { ok: true };
  }

  const vinSuffix = normalizeVinSuffix(vinSuffixRaw);
  if (!vinSuffix) {
    return {
      ok: false,
      errorCode: "VIN_REQUIRED",
      fieldErrors: { vin_suffix: [VIN_SUFFIX_REQUIRED_MESSAGE] },
    };
  }

  const { error } = await supabase.functions.invoke(VERIFY_VEHICLE_FUNCTION, {
    body: { ...vehicle, vin_suffix: vinSuffix },
  });

  if (!error) {
    return { ok: true };
  }

  const code = await readFunctionErrorCode(error);
  if (code) {
    return verifyFailure(code);
  }
  return { ok: false, errorCode: "NETWORK", error: NETWORK_APP_ERROR };
}
