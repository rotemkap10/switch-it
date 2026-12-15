import {
  isVehicleColor,
  type VehicleColor,
} from "@/lib/vehicle/colors";
import {
  type VehicleType,
} from "@/lib/vehicle/types";

export type VehicleProfileFields = {
  license_plate: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_year?: number | null;
  vehicle_color: string | null;
  vehicle_type: string | null;
  /** Set once verify-vehicle matched the plate in the Ministry of Transport registry. */
  plate_verified_at?: string | null;
};

export function isVehicleVerified(
  value: VehicleProfileFields | null | undefined,
): boolean {
  return Boolean(value?.plate_verified_at);
}

export function isVehicleProfileComplete(
  value: VehicleProfileFields | null | undefined,
): boolean {
  if (!value) {
    return false;
  }

  return (
    typeof value.license_plate === "string" &&
    value.license_plate.length > 0 &&
    typeof value.vehicle_make === "string" &&
    value.vehicle_make.trim().length > 0 &&
    typeof value.vehicle_model === "string" &&
    value.vehicle_model.trim().length > 0 &&
    typeof value.vehicle_color === "string" &&
    isVehicleColor(value.vehicle_color)
  );
}

export type CompleteVehicleProfile = {
  license_plate: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_year?: number | null;
  vehicle_color: VehicleColor;
  vehicle_type?: VehicleType | null;
};
