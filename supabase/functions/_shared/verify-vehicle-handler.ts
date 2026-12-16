import {
  normalizeRegistryPlate,
  normalizeVinSuffix,
  type RegistryLookup,
  vinSuffixMatches,
} from "./vehicle-registry.ts";

/**
 * verify-vehicle request handling, without Deno or Supabase imports so it can
 * be unit tested. index.ts supplies the real dependencies.
 */

export const VEHICLE_COLORS = [
  "white",
  "black",
  "gray",
  "silver",
  "blue",
  "red",
  "green",
  "yellow",
  "brown",
  "beige",
  "other",
] as const;

export const VEHICLE_TYPES = [
  "mini",
  "hatchback",
  "sedan",
  "suv",
  "pickup",
  "van",
  "other",
] as const;

export const MIN_VEHICLE_YEAR = 1990;

export type VerifyVehicleErrorCode =
  | "VERIFY_RATE_LIMITED"
  | "PLATE_NOT_FOUND"
  | "VIN_MISMATCH"
  | "PLATE_TAKEN"
  | "REGISTRY_UNAVAILABLE";

export type VerifiedVehicle = {
  license_plate: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year: number;
  vehicle_color: string;
  vehicle_type: string;
};

export type VerifyVehicleDeps = {
  getUserId: (jwt: string) => Promise<string | null>;
  verificationAllowed: (userId: string) => Promise<boolean>;
  recordAttempt: (userId: string, succeeded: boolean) => Promise<void>;
  lookup: (plate: string) => Promise<RegistryLookup>;
  saveVehicle: (
    userId: string,
    vehicle: VerifiedVehicle,
  ) => Promise<{ ok: true } | { ok: false; code: "PLATE_TAKEN" | "FAILED" }>;
  now?: () => Date;
};

export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

export function parseVerifyVehicleBody(
  raw: unknown,
  now: Date,
): { vehicle: VerifiedVehicle; vinSuffix: string } | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const body = raw as Record<string, unknown>;
  const plate = normalizeRegistryPlate(body.license_plate);
  const vinSuffix = normalizeVinSuffix(body.vin_suffix);
  const make = text(body.vehicle_make, 40);
  const model = text(body.vehicle_model, 40);
  const year = body.vehicle_year;
  const color = body.vehicle_color;
  const type = body.vehicle_type;

  if (!plate || !vinSuffix || !make || !model) {
    return null;
  }
  if (
    typeof year !== "number" ||
    !Number.isInteger(year) ||
    year < MIN_VEHICLE_YEAR ||
    year > now.getFullYear() + 1
  ) {
    return null;
  }
  if (!(VEHICLE_COLORS as readonly unknown[]).includes(color)) {
    return null;
  }
  if (!(VEHICLE_TYPES as readonly unknown[]).includes(type)) {
    return null;
  }

  return {
    vinSuffix,
    vehicle: {
      license_plate: plate,
      vehicle_make: make,
      vehicle_model: model,
      vehicle_year: year,
      vehicle_color: color as string,
      vehicle_type: type as string,
    },
  };
}

function failure(code: VerifyVehicleErrorCode, status: number): Response {
  return json({ error: code }, status);
}

export async function handleVerifyVehicle(
  req: Request,
  deps: VerifyVehicleDeps,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const jwt = (req.headers.get("Authorization") ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  if (!jwt) {
    return json({ error: "unauthorized" }, 401);
  }
  const userId = await deps.getUserId(jwt);
  if (!userId) {
    return json({ error: "unauthorized" }, 401);
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  const parsed = parseVerifyVehicleBody(raw, deps.now?.() ?? new Date());
  if (!parsed) {
    return json({ error: "invalid_body" }, 400);
  }

  if (!(await deps.verificationAllowed(userId))) {
    return failure("VERIFY_RATE_LIMITED", 429);
  }

  const lookup = await deps.lookup(parsed.vehicle.license_plate);
  if (lookup.status === "unavailable") {
    return failure("REGISTRY_UNAVAILABLE", 503);
  }
  if (lookup.status === "not_found") {
    await deps.recordAttempt(userId, false);
    return failure("PLATE_NOT_FOUND", 422);
  }
  if (!vinSuffixMatches(lookup.vehicle.vin, parsed.vinSuffix)) {
    await deps.recordAttempt(userId, false);
    return failure("VIN_MISMATCH", 422);
  }

  const saved = await deps.saveVehicle(userId, parsed.vehicle);
  if (!saved.ok) {
    if (saved.code === "PLATE_TAKEN") {
      await deps.recordAttempt(userId, false);
      return failure("PLATE_TAKEN", 409);
    }
    return json({ error: "save_failed" }, 500);
  }

  await deps.recordAttempt(userId, true);
  return json({ ok: true });
}
