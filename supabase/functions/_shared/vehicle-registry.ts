/**
 * Ministry of Transport vehicle registry on data.gov.il (private and
 * commercial vehicles). Public open data: no key, no owner details.
 *
 * Used by the verify-vehicle Edge Function (Deno) and by the app server for
 * prefilling the vehicle form (Node), so it has no imports.
 */

export const VEHICLE_REGISTRY_RESOURCE_ID =
  "053cea08-09bc-40ec-8f7a-156f0677aff3";

export const VEHICLE_REGISTRY_ENDPOINT =
  "https://data.gov.il/api/3/action/datastore_search";

export const VEHICLE_REGISTRY_TIMEOUT_MS = 8_000;

/** Characters of the chassis number (VIN) the user types to show they hold the vehicle license. */
export const VIN_SUFFIX_LENGTH = 4;

export type RegistryVehicle = {
  plate: string;
  /** e.g. "טויוטה יפן" — manufacturer and country, Hebrew. */
  manufacturer: string | null;
  /** Commercial name, e.g. "COROLLA". */
  model: string | null;
  year: number | null;
  /** Hebrew color, e.g. "שנהב לבן". */
  color: string | null;
  /** Full chassis number. Never send it to the browser. */
  vin: string | null;
};

export type RegistryLookup =
  | { status: "found"; vehicle: RegistryVehicle }
  | { status: "not_found" }
  | { status: "unavailable" };

const REGISTRY_FIELDS = [
  "mispar_rechev",
  "tozeret_nm",
  "kinuy_mishari",
  "shnat_yitzur",
  "tzeva_rechev",
  "misgeret",
] as const;

/** Digits only, 5 to 8 of them, or null. */
export function normalizeRegistryPlate(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }
  const digits = String(value).replace(/\D/g, "");
  return /^[0-9]{5,8}$/.test(digits) ? digits : null;
}

/** Upper-case letters and digits only, exactly VIN_SUFFIX_LENGTH of them, or null. */
export function normalizeVinSuffix(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return cleaned.length === VIN_SUFFIX_LENGTH ? cleaned : null;
}

export function vinSuffixMatches(
  vin: string | null | undefined,
  suffix: string,
): boolean {
  if (!vin) {
    return false;
  }
  const cleaned = vin.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (
    cleaned.length >= VIN_SUFFIX_LENGTH &&
    cleaned.slice(-VIN_SUFFIX_LENGTH) === suffix
  );
}

export function registryLookupUrl(plate: string): string {
  const params = new URLSearchParams({
    resource_id: VEHICLE_REGISTRY_RESOURCE_ID,
    filters: JSON.stringify({ mispar_rechev: Number(plate) }),
    fields: REGISTRY_FIELDS.join(","),
    limit: "1",
  });
  return `${VEHICLE_REGISTRY_ENDPOINT}?${params.toString()}`;
}

function asText(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }
  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

function asYear(value: unknown): number | null {
  const year = typeof value === "number" ? value : Number(value);
  return Number.isInteger(year) && year > 1900 && year < 2200 ? year : null;
}

export function parseRegistryResponse(
  plate: string,
  body: unknown,
): RegistryLookup {
  if (!body || typeof body !== "object") {
    return { status: "unavailable" };
  }
  const response = body as {
    success?: unknown;
    result?: { records?: unknown };
  };
  if (response.success !== true || !Array.isArray(response.result?.records)) {
    return { status: "unavailable" };
  }
  const record = response.result.records.find(
    (row: unknown) =>
      row &&
      typeof row === "object" &&
      normalizeRegistryPlate((row as Record<string, unknown>).mispar_rechev) ===
        plate,
  ) as Record<string, unknown> | undefined;
  if (!record) {
    return { status: "not_found" };
  }
  return {
    status: "found",
    vehicle: {
      plate,
      manufacturer: asText(record.tozeret_nm),
      model: asText(record.kinuy_mishari),
      year: asYear(record.shnat_yitzur),
      color: asText(record.tzeva_rechev),
      vin: asText(record.misgeret),
    },
  };
}

export async function lookupRegistryVehicle(
  plate: string,
  options: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<RegistryLookup> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? VEHICLE_REGISTRY_TIMEOUT_MS,
  );
  try {
    const response = await fetchImpl(registryLookupUrl(plate), {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { status: "unavailable" };
    }
    return parseRegistryResponse(plate, await response.json());
  } catch {
    return { status: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
