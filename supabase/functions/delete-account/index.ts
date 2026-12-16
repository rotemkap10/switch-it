/**
 * Deletes the caller's account.
 *
 * 1. Validates the caller's JWT and requires { "confirm": true }.
 * 2. anonymize_account (service role) refuses while a listing or claim is
 *    open, then clears personal data and keeps anonymous handoff records.
 * 3. Removes any old vehicle photos, then deletes the auth user.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  DELETE_ACCOUNT_CORS,
  handleDeleteAccount,
} from "../_shared/delete-account-handler.ts";

const VEHICLE_PHOTOS_BUCKET = "vehicle-photos";

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return new Response(JSON.stringify({ error: "misconfigured" }), {
      status: 500,
      headers: { ...DELETE_ACCOUNT_CORS, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return handleDeleteAccount(req, {
    getUserId: async (jwt) => {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: `Bearer ${jwt}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await userClient.auth.getUser(jwt);
      return error || !data.user ? null : data.user.id;
    },
    anonymize: async (userId) => {
      const { error } = await admin.rpc("anonymize_account", {
        p_user_id: userId,
      });
      if (!error) {
        return { ok: true };
      }
      if ((error.message ?? "").includes("ACCOUNT_HAS_OPEN_HANDOFF")) {
        return { ok: false, code: "ACCOUNT_HAS_OPEN_HANDOFF" };
      }
      console.error("delete-account: anonymize failed", error.code);
      return { ok: false, code: "FAILED" };
    },
    removeStoredFiles: async (userId) => {
      const bucket = admin.storage.from(VEHICLE_PHOTOS_BUCKET);
      const { data } = await bucket.list(userId, { limit: 100 });
      const paths = (data ?? []).map((file) => `${userId}/${file.name}`);
      if (paths.length > 0) {
        await bucket.remove(paths);
      }
    },
    deleteAuthUser: async (userId) => {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) {
        console.error("delete-account: auth delete failed", error.status);
        return false;
      }
      return true;
    },
  });
});
