"use server";

import { redirect } from "next/navigation";

import { APP_ERROR_MESSAGES, NETWORK_APP_ERROR } from "@/lib/feedback/error-map";
import { createClient } from "@/lib/supabase/server";
import { readFunctionErrorCode } from "@/lib/vehicle/save-vehicle";

const DELETE_ACCOUNT_FUNCTION = "delete-account";

export type DeleteAccountState = {
  error?: string;
  errorCode?: string;
};

/**
 * Deletes the signed-in account through the delete-account Edge Function,
 * clears the session cookies and sends the user to /account-deleted.
 */
export async function deleteAccount(): Promise<DeleteAccountState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { error } = await supabase.functions.invoke(DELETE_ACCOUNT_FUNCTION, {
    body: { confirm: true },
  });

  if (error) {
    const code = await readFunctionErrorCode(error);
    if (code === "ACCOUNT_HAS_OPEN_HANDOFF") {
      return { errorCode: code, error: APP_ERROR_MESSAGES.ACCOUNT_HAS_OPEN_HANDOFF };
    }
    if (code === "unauthorized") {
      return {
        errorCode: "NOT_AUTHENTICATED",
        error: APP_ERROR_MESSAGES.NOT_AUTHENTICATED,
      };
    }
    if (code) {
      return {
        errorCode: "ACCOUNT_DELETE_FAILED",
        error: APP_ERROR_MESSAGES.ACCOUNT_DELETE_FAILED,
      };
    }
    return { errorCode: "NETWORK", error: NETWORK_APP_ERROR };
  }

  // The user no longer exists on the server, so only clear this session.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/account-deleted");
}
