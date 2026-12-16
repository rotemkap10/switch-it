"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/require-user";
import { assertVehicleProfileCompleteForMutation } from "@/lib/auth/vehicle-access";
import { runHandoffAction } from "@/lib/feedback/action-recovery";
import {
  APP_ERROR_MESSAGES,
  GENERIC_APP_ERROR,
  mapAppError,
} from "@/lib/feedback/error-map";
import { flattenFieldErrors } from "@/lib/feedback/flatten-field-errors";
import {
  invalidPlateDigitsMessage,
  parseAttemptsRemaining,
} from "@/lib/handoff/plate-verification";
import { shouldRevalidateMapAfterClaimFailure } from "@/lib/map/stale-discovery-errors";
import {
  cancelClaimSchema,
  claimSpotSchema,
  completeClaimSchema,
  extendHandoffWaitSchema,
} from "@/lib/validations/claim";

export type ClaimSpotActionState = {
  error?: string;
  errorCode?: string;
  success?: boolean;
  claimId?: string;
  claimExpiresAt?: string;
};

export type CompleteClaimActionState = {
  error?: string;
  errorCode?: string;
  fieldErrors?: Record<string, string[]>;
  success?: boolean;
  claimId?: string;
  seekerCredits?: number;
  alreadyCompleted?: boolean;
  lockout?: boolean;
};

export type CancelClaimActionState = {
  error?: string;
  errorCode?: string;
  success?: boolean;
  alreadyCancelled?: boolean;
};

export type ExtendHandoffWaitActionState = {
  error?: string;
  errorCode?: string;
  success?: boolean;
  changed?: boolean;
  expiresAt?: string;
  hardCapAt?: string;
  extendedBySeconds?: number;
};

export async function claimSpot(
  _prevState: ClaimSpotActionState,
  formData: FormData,
): Promise<ClaimSpotActionState> {
  const parsed = claimSpotSchema.safeParse({
    spot_id: formData.get("spot_id"),
    seeker_latitude: formData.get("seeker_latitude"),
    seeker_longitude: formData.get("seeker_longitude"),
  });

  if (!parsed.success) {
    const locationIssue = parsed.error.issues.some(
      (issue) =>
        issue.path[0] === "seeker_latitude" ||
        issue.path[0] === "seeker_longitude",
    );
    if (locationIssue) {
      return {
        error: APP_ERROR_MESSAGES.LOCATION_REQUIRED,
        errorCode: "LOCATION_REQUIRED",
      };
    }
    return { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
  }

  return runHandoffAction(
    "claim_spot",
    "לא הצלחנו לתפוס את החניה.",
    { spotId: parsed.data.spot_id },
    async () => {
      const { supabase, user } = await requireUser();

      const vehicleCheck = await assertVehicleProfileCompleteForMutation(
        supabase,
        user.id,
      );
      if (!vehicleCheck.ok) {
        return {
          error: APP_ERROR_MESSAGES.VEHICLE_PROFILE_REQUIRED,
          errorCode: "VEHICLE_PROFILE_REQUIRED",
        };
      }

      const { data, error } = await supabase.rpc("claim_spot", {
        p_spot_id: parsed.data.spot_id,
        p_seeker_latitude: parsed.data.seeker_latitude,
        p_seeker_longitude: parsed.data.seeker_longitude,
      });

      if (error) {
        const mapped = mapAppError(error, "לא הצלחנו לתפוס את החניה.");
        if (shouldRevalidateMapAfterClaimFailure(mapped.code)) {
          revalidatePath("/map");
        }
        return { error: mapped.message, errorCode: mapped.code };
      }

      const row = Array.isArray(data) ? data[0] : data;

      if (
        !row ||
        typeof row !== "object" ||
        typeof (row as { claim_id?: unknown }).claim_id !== "string"
      ) {
        return { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
      }

      const result = row as {
        claim_id: string;
        spot_id: string;
        claim_expires_at: string;
      };

      revalidatePath("/map");

      return {
        success: true,
        claimId: result.claim_id,
        claimExpiresAt: result.claim_expires_at,
      };
    },
  );
}

export async function completeClaim(
  _prevState: CompleteClaimActionState,
  formData: FormData,
): Promise<CompleteClaimActionState> {
  const parsed = completeClaimSchema.safeParse({
    claim_id: formData.get("claim_id"),
    plate_suffix: formData.get("plate_suffix"),
  });

  if (!parsed.success) {
    return { fieldErrors: flattenFieldErrors(parsed.error) };
  }

  return runHandoffAction(
    "complete_claim",
    "לא הצלחנו להשלים את המסירה.",
    { claimId: parsed.data.claim_id },
    async () => {
      const { supabase } = await requireUser();
      const { data, error } = await supabase.rpc("complete_claim", {
        p_claim_id: parsed.data.claim_id,
        p_plate_suffix: parsed.data.plate_suffix,
      });

      if (error) {
        const mapped = mapAppError(error, "לא הצלחנו להשלים את המסירה.");

        if (mapped.code === "HANDOFF_TEMPORARILY_LOCKED") {
          return {
            error: mapped.message,
            errorCode: mapped.code,
            lockout: true,
          };
        }

        if (
          mapped.code === "INVALID_PLATE_DIGITS" ||
          mapped.code === "INVALID_HANDOFF_CODE"
        ) {
          return {
            error: invalidPlateDigitsMessage(parseAttemptsRemaining(error)),
            errorCode: mapped.code,
          };
        }

        return {
          error: mapped.message,
          errorCode: mapped.code,
        };
      }

      const row = Array.isArray(data) ? data[0] : data;
      const outcome =
        row && typeof row === "object"
          ? (row as { outcome?: unknown }).outcome
          : undefined;

      // Wrong digits come back as a result so the attempt count persists.
      if (outcome === "locked") {
        return {
          error: APP_ERROR_MESSAGES.HANDOFF_TEMPORARILY_LOCKED,
          errorCode: "HANDOFF_TEMPORARILY_LOCKED",
          lockout: true,
        };
      }
      if (outcome === "invalid_digits") {
        const remaining = (row as { attempts_remaining?: unknown })
          .attempts_remaining;
        return {
          error: invalidPlateDigitsMessage(
            typeof remaining === "number" ? remaining : null,
          ),
          errorCode: "INVALID_PLATE_DIGITS",
        };
      }

      if (
        !row ||
        typeof row !== "object" ||
        typeof (row as { claim_id?: unknown }).claim_id !== "string" ||
        typeof (row as { seeker_credits?: unknown }).seeker_credits !== "number"
      ) {
        return { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
      }

      const result = row as {
        claim_id: string;
        spot_id: string;
        seeker_credits: number;
        already_completed: boolean;
      };

      revalidatePath("/map");
      revalidatePath("/profile");
      revalidatePath("/spots/new");

      return {
        success: true,
        claimId: result.claim_id,
        seekerCredits: result.seeker_credits,
        alreadyCompleted: Boolean(result.already_completed),
      };
    },
  );
}

export async function cancelClaim(
  _prevState: CancelClaimActionState,
  formData: FormData,
): Promise<CancelClaimActionState> {
  const parsed = cancelClaimSchema.safeParse({
    claim_id: formData.get("claim_id"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
  }

  return runHandoffAction(
    "cancel_claim",
    "לא הצלחנו לבטל את המסירה.",
    { claimId: parsed.data.claim_id },
    async () => {
      const { supabase } = await requireUser();
      const { data, error } = await supabase.rpc("cancel_claim", {
        p_claim_id: parsed.data.claim_id,
        p_reason: parsed.data.reason,
      });

      if (error) {
        const mapped = mapAppError(error, "לא הצלחנו לבטל את המסירה.");
        return { error: mapped.message, errorCode: mapped.code };
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (!row || typeof row !== "object") {
        return { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
      }

      revalidatePath("/map");
      revalidatePath("/spots/new");

      return {
        success: true,
        alreadyCancelled: Boolean(
          (row as { already_cancelled?: boolean }).already_cancelled,
        ),
      };
    },
  );
}

export async function extendHandoffWait(
  _prevState: ExtendHandoffWaitActionState,
  formData: FormData,
): Promise<ExtendHandoffWaitActionState> {
  const parsed = extendHandoffWaitSchema.safeParse({
    claim_id: formData.get("claim_id"),
  });

  if (!parsed.success) {
    return { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
  }

  return runHandoffAction(
    "extend_handoff_wait",
    "לא הצלחנו להאריך את ההמתנה.",
    { claimId: parsed.data.claim_id },
    async () => {
      const { supabase } = await requireUser();
      const { data, error } = await supabase.rpc("extend_handoff_wait", {
        p_claim_id: parsed.data.claim_id,
      });

      if (error) {
        const mapped = mapAppError(error, "לא הצלחנו להאריך את ההמתנה.");
        return { error: mapped.message, errorCode: mapped.code };
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (
        !row ||
        typeof row !== "object" ||
        typeof (row as { expires_at?: unknown }).expires_at !== "string"
      ) {
        return { error: GENERIC_APP_ERROR, errorCode: "UNKNOWN" };
      }

      const result = row as {
        claim_id: string;
        spot_id: string;
        expires_at: string;
        hard_cap_at: string;
        extended_by_seconds: number;
        changed: boolean;
      };

      revalidatePath("/spots/new");
      revalidatePath("/map");

      return {
        success: true,
        changed: Boolean(result.changed),
        expiresAt: result.expires_at,
        hardCapAt: result.hard_cap_at,
        extendedBySeconds:
          typeof result.extended_by_seconds === "number"
            ? result.extended_by_seconds
            : 0,
      };
    },
  );
}
