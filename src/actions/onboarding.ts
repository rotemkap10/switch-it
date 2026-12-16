"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAuthenticatedVehicleAccess } from "@/lib/auth/vehicle-access";
import { runHandoffAction } from "@/lib/feedback/action-recovery";
import { flattenFieldErrors } from "@/lib/feedback/flatten-field-errors";
import { withFeedbackQuery } from "@/lib/feedback/success-keys";
import { updateVehicleSchema } from "@/lib/validations/vehicle";
import { saveVehicle } from "@/lib/vehicle/save-vehicle";

export type OnboardingVehicleActionState = {
  error?: string;
  errorCode?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function completeVehicleOnboarding(
  _prevState: OnboardingVehicleActionState,
  formData: FormData,
): Promise<OnboardingVehicleActionState> {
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
    "complete_vehicle_onboarding",
    "לא הצלחנו לשמור את פרטי הרכב.",
    {},
    async () => {
      const { supabase, user } = await requireAuthenticatedVehicleAccess({
        mode: "onboarding-only",
      });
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

      revalidatePath("/onboarding/vehicle");
      revalidatePath("/profile");
      revalidatePath("/map");
      revalidatePath("/spots/new");

      redirect(withFeedbackQuery("/map", "vehicle-added"));
    },
  );
}
