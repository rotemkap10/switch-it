import type { RegistryVehicle } from "../../../supabase/functions/_shared/vehicle-registry";
import {
  matchMake,
  normalizeVehicleKey,
  VEHICLE_CATALOG,
} from "@/lib/vehicle/catalog";
import type { VehicleColor } from "@/lib/vehicle/colors";

/**
 * Turns a Ministry of Transport registry record into values for the vehicle
 * form. Only fills what maps confidently; the user can change anything.
 */

export type RegistryPrefill = {
  make: string | null;
  model: string | null;
  year: number | null;
  color: VehicleColor | null;
  /** Shown to the user, e.g. "טויוטה יפן COROLLA 2020, שנהב לבן". */
  description: string;
};

/** Registry manufacturer names start with the Hebrew make, then the country. */
const HEBREW_MAKES: ReadonlyArray<readonly [string, string]> = [
  ["מרצדס", "Mercedes-Benz"],
  ["מרוטי סוזוקי", "Suzuki"],
  ["ב מ וו", "BMW"],
  ["בי ווי די", "BYD"],
  ["מ.ג'י", "MG"],
  ["מ.ג׳י", "MG"],
  ["אאודי", "Audi"],
  ["אודי", "Audi"],
  ["שברולט", "Chevrolet"],
  ["סיטרואן", "Citroen"],
  ["קופרה", "Cupra"],
  ["דאצ'יה", "Dacia"],
  ["דאציה", "Dacia"],
  ["פיאט", "Fiat"],
  ["פורד", "Ford"],
  ["ג'ילי", "Geely"],
  ["הונדה", "Honda"],
  ["יונדאי", "Hyundai"],
  ["קיה", "Kia"],
  ["לקסוס", "Lexus"],
  ["מזדה", "Mazda"],
  ["מיצובישי", "Mitsubishi"],
  ["ניסאן", "Nissan"],
  ["אופל", "Opel"],
  ["פיג'ו", "Peugeot"],
  ["רנו", "Renault"],
  ["סיאט", "Seat"],
  ["סקודה", "Skoda"],
  ["סובארו", "Subaru"],
  ["סוזוקי", "Suzuki"],
  ["טסלה", "Tesla"],
  ["טויוטה", "Toyota"],
  ["פולקסווגן", "Volkswagen"],
  ["וולבו", "Volvo"],
];

export function registryMakeToCatalog(
  manufacturer: string | null | undefined,
): string | null {
  const name = manufacturer?.trim() ?? "";
  if (!name) {
    return null;
  }
  for (const [hebrew, catalogName] of HEBREW_MAKES) {
    if (
      name === hebrew ||
      name.startsWith(`${hebrew} `) ||
      name.startsWith(`${hebrew}-`)
    ) {
      return matchMake(catalogName)?.name ?? null;
    }
  }
  return null;
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_match, sep: string, ch: string) => sep + ch.toUpperCase());
}

const MIN_PREFIX_MATCH = 3;

export function registryModelToCatalog(
  make: string | null,
  commercialName: string | null | undefined,
): string | null {
  const raw = commercialName?.trim() ?? "";
  if (!raw) {
    return null;
  }
  const catalogMake = make
    ? VEHICLE_CATALOG.find((entry) => entry.name === make)
    : undefined;
  if (!catalogMake) {
    return raw.length <= 40 ? titleCase(raw) : null;
  }

  const makeKey = normalizeVehicleKey(catalogMake.name);
  // "NEW OCTAVIA" → Octavia, "MAZDA CX-5" → CX-5.
  const fullKey = normalizeVehicleKey(raw.replace(/^NEW\s+/i, ""));
  const candidates = [fullKey];
  if (makeKey && fullKey.startsWith(makeKey) && fullKey.length > makeKey.length) {
    candidates.push(fullKey.slice(makeKey.length));
  }

  for (const key of candidates) {
    const exact = catalogMake.models.find(
      (model) => normalizeVehicleKey(model.name) === key,
    );
    if (exact) {
      return exact.name;
    }
  }

  let best: string | null = null;
  let bestLength = 0;
  for (const key of candidates) {
    for (const model of catalogMake.models) {
      const modelKey = normalizeVehicleKey(model.name);
      if (
        modelKey.length >= MIN_PREFIX_MATCH &&
        modelKey.length > bestLength &&
        key.startsWith(modelKey)
      ) {
        best = model.name;
        bestLength = modelKey.length;
      }
    }
  }
  if (best) {
    return best;
  }
  return raw.length <= 40 ? titleCase(raw) : null;
}

/** First color word in the registry text decides; "אפור כחול" is gray. */
const COLOR_WORDS: ReadonlyArray<readonly [string, VehicleColor]> = [
  ["לבן", "white"],
  ["שנהב", "white"],
  ["שן פיל", "white"],
  ["שחור", "black"],
  ["אפור", "gray"],
  ["פלדה", "gray"],
  ["כסף", "silver"],
  ["כסוף", "silver"],
  ["פלטינה", "silver"],
  ["כחול", "blue"],
  ["תכלת", "blue"],
  ["טורקיז", "blue"],
  ["אדום", "red"],
  ["בורדו", "red"],
  ["ירוק", "green"],
  ["ירקרק", "green"],
  ["זית", "green"],
  ["צהוב", "yellow"],
  ["זהב", "yellow"],
  ["זהוב", "yellow"],
  ["חום", "brown"],
  ["קפה", "brown"],
  ["ברונזה", "brown"],
  ["נחושת", "brown"],
  ["בז", "beige"],
  ["קרם", "beige"],
  ["סהרה", "beige"],
];

export function registryColorToApp(
  color: string | null | undefined,
): VehicleColor | null {
  const text = color?.trim() ?? "";
  if (!text || text === "לא ידוע") {
    return null;
  }
  let best: VehicleColor | null = null;
  let bestIndex = Number.POSITIVE_INFINITY;
  for (const [word, value] of COLOR_WORDS) {
    const index = text.indexOf(word);
    if (index !== -1 && index < bestIndex) {
      best = value;
      bestIndex = index;
    }
  }
  return best ?? "other";
}

export function registryPrefill(vehicle: RegistryVehicle): RegistryPrefill {
  const make = registryMakeToCatalog(vehicle.manufacturer);
  const description = [
    [vehicle.manufacturer, vehicle.model, vehicle.year]
      .filter((part) => part != null && part !== "")
      .join(" "),
    vehicle.color,
  ]
    .filter(Boolean)
    .join(", ");
  return {
    make,
    model: make ? registryModelToCatalog(make, vehicle.model) : null,
    year: vehicle.year,
    color: registryColorToApp(vehicle.color),
    description,
  };
}
