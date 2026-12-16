import Link from "next/link";

import { Alert } from "@/components/ui/Alert";
import { requireUser } from "@/lib/auth/require-user";
import { getAuthenticatedVehicleStatus } from "@/lib/auth/vehicle-status";
import { runRscQuery } from "@/lib/server/rsc-recovery";

export async function VehicleSetupReminder() {
  const show = await runRscQuery(
    "vehicle_setup_reminder",
    async () => {
      const { supabase, user } = await requireUser();
      const status = await getAuthenticatedVehicleStatus(supabase, user.id);
      return !status.vehicleComplete && status.hasActiveHandoff;
    },
    false,
  );

  if (!show) {
    return null;
  }

  return (
    <div className="px-4 pt-3 md:px-0">
      <Alert tone="info">
        הוסיפו את פרטי הרכב אחרי המסירה, כדי שיהיה קל יותר לזהות אתכם בפעם הבאה.{" "}
        <Link
          href="/profile"
          className="font-medium text-accent-hover underline-offset-2 hover:underline"
        >
          השלמת פרטי הרכב
        </Link>
      </Alert>
    </div>
  );
}
