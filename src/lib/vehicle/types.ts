export const VEHICLE_TYPES = [
  "mini",
  "hatchback",
  "sedan",
  "suv",
  "pickup",
  "van",
  "other",
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  mini: "מיני",
  hatchback: "האצ׳בק",
  sedan: "סדאן",
  suv: "רכב שטח",
  pickup: "טנדר",
  van: "מסחרית",
  other: "אחר",
};

export function isVehicleType(value: string): value is VehicleType {
  return (VEHICLE_TYPES as readonly string[]).includes(value);
}
