/**
 * delete-account request handling, without Deno or Supabase imports so it can
 * be unit tested. index.ts supplies the real dependencies.
 */

export type AnonymizeResult =
  | { ok: true }
  | { ok: false; code: "ACCOUNT_HAS_OPEN_HANDOFF" | "FAILED" };

export type DeleteAccountDeps = {
  getUserId: (jwt: string) => Promise<string | null>;
  anonymize: (userId: string) => Promise<AnonymizeResult>;
  /** Best effort: leftovers from the old vehicle photo feature. */
  removeStoredFiles: (userId: string) => Promise<void>;
  deleteAuthUser: (userId: string) => Promise<boolean>;
};

export const DELETE_ACCOUNT_CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...DELETE_ACCOUNT_CORS, "Content-Type": "application/json" },
  });
}

export async function handleDeleteAccount(
  req: Request,
  deps: DeleteAccountDeps,
): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: DELETE_ACCOUNT_CORS });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const jwt = (req.headers.get("Authorization") ?? "")
    .replace(/^Bearer\s+/i, "")
    .trim();
  if (!jwt) {
    return json({ error: "unauthorized" }, 401);
  }
  const userId = await deps.getUserId(jwt);
  if (!userId) {
    return json({ error: "unauthorized" }, 401);
  }

  // Guards against a stray call: the app sends this only after the user
  // confirmed.
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  if (
    !raw ||
    typeof raw !== "object" ||
    (raw as Record<string, unknown>).confirm !== true
  ) {
    return json({ error: "invalid_body" }, 400);
  }

  const anonymized = await deps.anonymize(userId);
  if (!anonymized.ok) {
    return anonymized.code === "ACCOUNT_HAS_OPEN_HANDOFF"
      ? json({ error: "ACCOUNT_HAS_OPEN_HANDOFF" }, 409)
      : json({ error: "ACCOUNT_DELETE_FAILED" }, 500);
  }

  try {
    await deps.removeStoredFiles(userId);
  } catch {
    // Not worth failing the deletion over.
  }

  // anonymize_account is safe to repeat, so a failure here can be retried.
  if (!(await deps.deleteAuthUser(userId))) {
    return json({ error: "ACCOUNT_DELETE_FAILED" }, 503);
  }

  return json({ ok: true });
}
