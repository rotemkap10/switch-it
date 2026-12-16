/**
 * Verifies the caller's vehicle against the Ministry of Transport registry
 * and stores it.
 *
 * 1. Validates the caller's JWT.
 * 2. Refuses after 5 failed checks in an hour.
 * 3. Looks the plate up on data.gov.il and compares the last 4 characters of
 *    the chassis number (VIN) the user typed from their vehicle license.
 * 4. Saves plate and details with save_verified_vehicle (service role), which
 *    also enforces one verified account per plate.
 *
 * Neither the plate nor the VIN is logged.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { lookupRegistryVehicle } from "../_shared/vehicle-registry.ts";
import {
  CORS,
  handleVerifyVehicle,
} from "../_shared/verify-vehicle-handler.ts";

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return new Response(JSON.stringify({ error: "misconfigured" }), {
      status: 500,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return handleVerifyVehicle(req, {
    getUserId: async (jwt) => {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: `Bearer ${jwt}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await userClient.auth.getUser(jwt);
      return error || !data.user ? null : data.user.id;
    },
    verificationAllowed: async (userId) => {
      const { data, error } = await admin.rpc("vehicle_verification_allowed", {
        p_user_id: userId,
      });
      return !error && data === true;
    },
    recordAttempt: async (userId, succeeded) => {
      const { error } = await admin.rpc("record_vehicle_verification_attempt", {
        p_user_id: userId,
        p_succeeded: succeeded,
      });
      if (error) {
        console.error("verify-vehicle: could not record attempt", error.code);
      }
    },
    lookup: (plate) => lookupRegistryVehicle(plate),
    saveVehicle: async (userId, vehicle) => {
      const { error } = await admin.rpc("save_verified_vehicle", {
        p_user_id: userId,
        p_license_plate: vehicle.license_plate,
        p_vehicle_make: vehicle.vehicle_make,
        p_vehicle_model: vehicle.vehicle_model,
        p_vehicle_year: vehicle.vehicle_year,
        p_vehicle_color: vehicle.vehicle_color,
        p_vehicle_type: vehicle.vehicle_type,
      });
      if (!error) {
        return { ok: true };
      }
      if ((error.message ?? "").includes("PLATE_TAKEN")) {
        return { ok: false, code: "PLATE_TAKEN" };
      }
      console.error("verify-vehicle: save failed", error.code);
      return { ok: false, code: "FAILED" };
    },
  });
});
