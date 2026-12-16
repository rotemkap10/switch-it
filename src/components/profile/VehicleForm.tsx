"use client";

import { useActionState, useRef, useState } from "react";

import {
  updateVehicle,
  type VehicleActionState,
} from "@/actions/profile";
import { useActionFeedback } from "@/components/feedback/useActionFeedback";
import { VehicleProfileSummary } from "@/components/profile/VehicleProfileSummary";
import { VehicleFields } from "@/components/vehicle/VehicleFields";
import { Button } from "@/components/ui/Button";
import { FEEDBACK_SUCCESS_KEYS } from "@/lib/feedback/success-keys";
import {
  isVehicleProfileComplete,
  isVehicleVerified,
  type VehicleProfileFields,
} from "@/lib/vehicle/profile-fields";

const initialState: VehicleActionState = {};

export type VehicleFormValues = VehicleProfileFields;

function isReady(vehicle: VehicleProfileFields | null | undefined): boolean {
  return isVehicleProfileComplete(vehicle) && isVehicleVerified(vehicle);
}

type VehicleFormProps = {
  initialVehicle: VehicleFormValues;
  requiresSetup?: boolean;
};

export function VehicleForm({
  initialVehicle,
  requiresSetup = false,
}: VehicleFormProps) {
  const hasVehicle = isReady(initialVehicle);
  const [editing, setEditing] = useState(
    () => requiresSetup || !hasVehicle,
  );
  const [formKey, setFormKey] = useState(0);
  const editButtonRef = useRef<HTMLButtonElement>(null);

  const [state, dispatch, pending] = useActionState(
    async (prev: VehicleActionState, formData: FormData) => {
      const result = await updateVehicle(prev, formData);
      if (result.success && isReady(result.vehicle)) {
        setEditing(false);
        queueMicrotask(() => editButtonRef.current?.focus());
      }
      return result;
    },
    initialState,
  );

  useActionFeedback(state, {
    successMessage: FEEDBACK_SUCCESS_KEYS["vehicle-updated"],
    toastErrors: true,
  });

  const saved = state.vehicle ?? initialVehicle;
  const savedComplete = isReady(saved);
  const needsVerificationOnly = isVehicleProfileComplete(saved) && !savedComplete;
  const showEditor = editing || !savedComplete;

  function startEditing() {
    setFormKey((key) => key + 1);
    setEditing(true);
  }

  function cancelEditing() {
    if (!savedComplete) {
      return;
    }
    setFormKey((key) => key + 1);
    setEditing(false);
    queueMicrotask(() => editButtonRef.current?.focus());
  }

  return (
    <div className="flex flex-col gap-4">
      {requiresSetup && !savedComplete && !state.success ? (
        <div
          className="rounded-[var(--radius-card)] border border-dashed border-border bg-accent-soft/50 px-3.5 py-2.5 text-sm text-muted"
          data-testid="vehicle-setup-required"
        >
          {needsVerificationOnly
            ? "צריך לאמת את הרכב מול רישיון הרכב לפני שאפשר לפרסם או לתפוס חניות."
            : "צריך להוסיף רכב לפני שאפשר לפרסם או לתפוס חניות."}
        </div>
      ) : null}

      {!showEditor ? (
        <div className="flex flex-col gap-4" data-testid="vehicle-summary-panel">
          <VehicleProfileSummary
            vehicle={saved}
            variant="stacked"
            entranceAnimation
          />
          <Button
            ref={editButtonRef}
            type="button"
            variant="secondary"
            onClick={startEditing}
            className="mobile-form-primary sm:!mx-0 sm:!w-auto"
            aria-expanded={false}
            aria-controls="vehicle-edit-panel"
          >
            עריכת פרטי הרכב
          </Button>
        </div>
      ) : (
        <div
          id="vehicle-edit-panel"
          className="motion-reveal-panel is-open"
          data-testid="vehicle-edit-panel"
          role="region"
          aria-label="עריכת פרטי הרכב"
        >
          <div className="motion-reveal-panel-inner">
            <form action={dispatch} className="mobile-form-fields" key={formKey}>
              <VehicleFields
                key={formKey}
                initialVehicle={saved}
                disabled={pending}
                showSummary={false}
                showPreview
                previewSize="hero"
                previewEmphasis
                state={state}
              />

              {requiresSetup ? (
                <input type="hidden" name="complete_setup" value="1" />
              ) : null}

              <div className="mobile-form-actions">
                {savedComplete ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={cancelEditing}
                    disabled={pending}
                    className="min-h-[var(--app-tap-min)]"
                    aria-expanded={true}
                    aria-controls="vehicle-edit-panel"
                  >
                    ביטול
                  </Button>
                ) : (
                  <span />
                )}
                <Button
                  type="submit"
                  loading={pending}
                  disabled={pending}
                  aria-busy={pending}
                  className="mobile-form-primary sm:!w-auto"
                >
                  {pending
                    ? "שומרים…"
                    : requiresSetup
                      ? "שמירה והמשך"
                      : "שמירת השינויים"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
