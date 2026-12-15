"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/require-user";
import { runHandoffAction } from "@/lib/feedback/action-recovery";
import { mapAppError } from "@/lib/feedback/error-map";
import { flattenFieldErrors } from "@/lib/feedback/flatten-field-errors";
import { withFeedbackQuery } from "@/lib/feedback/success-keys";
import { updateDisplayNameSchema } from "@/lib/validations/profile";
import { updateVehicleSchema } from "@/lib/validations/vehicle";
import {
  saveVehicle,
  VEHICLE_SELECT_WITH_VERIFICATION,
} from "@/lib/vehicle/save-vehicle";

export type ProfileActionState = {
  error?: string;
  errorCode?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
  displayName?: string;
};

export type VehicleActionState = {
  error?: string;
  errorCode?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
  vehicle?: {
    license_plate: string | null;
    vehicle_make: string | null;
    vehicle_model: string | null;
    vehicle_year?: number | null;
    vehicle_color: string | null;
    vehicle_type: string | null;
    plate_verified_at?: string | null;
  } | null;
};

export async function updateDisplayName(
  _prevState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const parsed = updateDisplayNameSchema.safeParse({
    display_name: formData.get("display_name"),
  });

  if (!parsed.success) {
    return { fieldErrors: flattenFieldErrors(parsed.error) };
  }

  return runHandoffAction(
    "update_display_name",
    "לא הצלחנו לעדכן את שם התצוגה.",
    {},
    async () => {
      const { display_name } = parsed.data;
      const { supabase, user } = await requireUser();

      const { data, error } = await supabase
        .from("profiles")
        .update({ display_name })
        .eq("id", user.id)
        .select("display_name")
        .single();

      if (error || !data) {
        const mapped = mapAppError(error, "לא הצלחנו לעדכן את שם התצוגה.");
        return { error: mapped.message, errorCode: mapped.code };
      }

      revalidatePath("/profile");

      return {
        success: true,
        displayName: data.display_name,
      };
    },
  );
}

export async function updateVehicle(
  _prevState: VehicleActionState,
  formData: FormData,
): Promise<VehicleActionState> {
  const parsed = updateVehicleSchema.safeParse({
    license_plate: String(formData.get("license_plate") ?? ""),
    vehicle_make: String(formData.get("vehicle_make") ?? ""),
    vehicle_model: String(formData.get("vehicle_model") ?? ""),
    vehicle_year: String(formData.get("vehicle_year") ?? ""),
    vehicle_color: String(formData.get("vehicle_color") ?? ""),
    vehicle_type: String(formData.get("vehicle_type") ?? ""),
  });

  if (!parsed.success) {
    return { fieldErrors: flattenFieldErrors(parsed.error) };
  }

  return runHandoffAction(
    "update_vehicle",
    "לא הצלחנו לעדכן את פרטי הרכב.",
    {},
    async () => {
      const { supabase, user } = await requireUser();
      const completeSetup = formData.get("complete_setup") === "1";

      const saved = await saveVehicle(
        supabase,
        user.id,
        parsed.data,
        String(formData.get("vin_suffix") ?? ""),
      );

      if (!saved.ok) {
        return {
          error: saved.error,
          errorCode: saved.errorCode,
          fieldErrors: saved.fieldErrors,
        };
      }

      const { data, error } = await supabase
        .from("profiles")
        .select(VEHICLE_SELECT_WITH_VERIFICATION)
        .eq("id", user.id)
        .single();

      if (error || !data) {
        const mapped = mapAppError(error, "לא הצלחנו לעדכן את פרטי הרכב.");
        return { error: mapped.message, errorCode: mapped.code };
      }

      revalidatePath("/profile");
      revalidatePath("/onboarding/vehicle");
      revalidatePath("/map");
      revalidatePath("/spots/new");

      if (completeSetup) {
        redirect(withFeedbackQuery("/map", "vehicle-updated"));
      }

      return {
        success: true,
        vehicle: data,
      };
    },
  );
}
