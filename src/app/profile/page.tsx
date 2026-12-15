import { AuthenticatedShell } from "@/components/auth/AuthenticatedShell";
import { DeleteAccountSection } from "@/components/profile/DeleteAccountSection";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { ProfileSummaryRow } from "@/components/profile/ProfileSummaryRow";
import { NotificationsStatus } from "@/components/profile/NotificationsStatus";
import { SensoryPreferences } from "@/components/profile/SensoryPreferences";
import { VehicleForm } from "@/components/profile/VehicleForm";
import { Alert } from "@/components/ui/Alert";
import { requireAuthenticatedVehicleAccess } from "@/lib/auth/vehicle-access";

export default async function ProfilePage() {
  const { supabase, user, status } = await requireAuthenticatedVehicleAccess({
    mode: "allow-incomplete",
  });

  const { data: profile, error } = await supabase
    .from("profiles")
    .select(
      "display_name, credits, role, license_plate, vehicle_make, vehicle_model, vehicle_year, vehicle_color, vehicle_type, plate_verified_at",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    return (
      <AuthenticatedShell
        title="פרופיל"
        vehicleAccess="allow-incomplete"
        headerAlign="center"
      >
        <Alert tone="error">לא הצלחנו לטעון את הפרופיל.</Alert>
      </AuthenticatedShell>
    );
  }

  const vehicle = {
    license_plate: profile.license_plate,
    vehicle_make: profile.vehicle_make,
    vehicle_model: profile.vehicle_model,
    vehicle_year:
      typeof profile.vehicle_year === "number" ? profile.vehicle_year : null,
    vehicle_color: profile.vehicle_color,
    vehicle_type: profile.vehicle_type,
    plate_verified_at: profile.plate_verified_at,
  };

  return (
    <AuthenticatedShell
      title="פרופיל"
      vehicleAccess="allow-incomplete"
      headerAlign="center"
    >
      <div className="profile-page" data-testid="profile-layout">
        <ProfileSummaryRow email={user.email} credits={profile.credits} />

        <section
          className="mobile-form-section"
          aria-labelledby="profile-display-name-title"
        >
          <h2
            id="profile-display-name-title"
            className="mobile-form-section-title"
          >
            שם תצוגה
          </h2>
          <ProfileForm initialDisplayName={profile.display_name} />
        </section>

        <section
          className="mobile-form-section"
          aria-labelledby="profile-notifications-title"
        >
          <h2
            id="profile-notifications-title"
            className="mobile-form-section-title"
          >
            התראות
          </h2>
          <NotificationsStatus />
        </section>

        <section
          className="mobile-form-section"
          aria-labelledby="profile-feedback-title"
        >
          <h2 id="profile-feedback-title" className="mobile-form-section-title">
            צלילים ורטט
          </h2>
          <p className="mobile-form-section-helper">
            צלילים ורטט לאירועים חשובים במסירה, רק במכשיר הזה.
          </p>
          <SensoryPreferences />
        </section>

        <section
          className="mobile-form-section"
          aria-labelledby="profile-vehicle-title"
        >
          <h2 id="profile-vehicle-title" className="mobile-form-section-title">
            הרכב שלכם
          </h2>
          <p className="mobile-form-section-helper">
            עוזר לזהות אתכם בזמן המסירה.
          </p>
          <VehicleForm
            initialVehicle={vehicle}
            requiresSetup={!status.vehicleComplete}
          />
        </section>

        <section
          className="mobile-form-section"
          aria-labelledby="profile-delete-account-title"
        >
          <h2
            id="profile-delete-account-title"
            className="mobile-form-section-title"
          >
            מחיקת החשבון
          </h2>
          <p className="mobile-form-section-helper">
            מוחקת את החשבון ואת פרטי הרכב לצמיתות.
          </p>
          <DeleteAccountSection />
        </section>
      </div>
    </AuthenticatedShell>
  );
}
