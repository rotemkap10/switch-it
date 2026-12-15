import { AuthBrand } from "@/components/brand/AuthBrand";
import { OnboardingVehicleForm } from "@/components/onboarding/OnboardingVehicleForm";
import { InitialShellReadyMarker } from "@/components/shell/InitialShellReadyMarker";
import { requireAuthenticatedVehicleAccess } from "@/lib/auth/vehicle-access";

const emptyVehicle = {
  license_plate: null,
  vehicle_make: null,
  vehicle_model: null,
  vehicle_year: null,
  vehicle_color: null,
  vehicle_type: null,
};

export default async function VehicleOnboardingPage() {
  const { status } = await requireAuthenticatedVehicleAccess({
    mode: "onboarding-only",
  });
  const initialVehicle = status.vehicle ?? emptyVehicle;

  return (
    <main className="auth-page motion-page-enter" data-testid="onboarding-vehicle-page">
      <InitialShellReadyMarker />
      <AuthBrand />
      <div className="auth-page-header">
        {status.vehicleDetailsComplete ? (
          <>
            <h1 className="auth-page-title">אימות הרכב</h1>
            <p className="auth-page-helper">
              כדי להמשיך לפרסם ולתפוס חניות, אמתו את הרכב מול מאגר משרד
              התחבורה. צריך רק את רישיון הרכב.
            </p>
          </>
        ) : (
          <>
            <p className="auth-step-label">שלב 2 מתוך 2</p>
            <h1 className="auth-page-title">ספרו לנהגים מה לחפש</h1>
            <p className="auth-page-helper">
              פרטי הרכב עוזרים לנהג השני לזהות אתכם בזמן המסירה. נאמת אותם
              מול מאגר משרד התחבורה.
            </p>
          </>
        )}
      </div>
      <div className="mobile-form-surface">
        <OnboardingVehicleForm initialVehicle={initialVehicle} />
      </div>
    </main>
  );
}
