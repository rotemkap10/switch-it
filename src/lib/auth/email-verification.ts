/**
 * Helpers for Supabase Auth email confirmation (signup verify / resend).
 * Supabase Auth remains the source of truth — no app-level verified flag.
 *
 * With Confirm email enabled, signUp for an existing confirmed address often
 * returns a fake/obfuscated success (anti-enumeration). Empty `identities` is
 * an unofficial heuristic — we do NOT treat it as a reliable “account exists”
 * signal for user-facing errors. Only explicit Auth error codes/messages do.
 */

export const EMAIL_VERIFICATION_REQUIRED_MESSAGE =
  "צריך לאשר את האימייל לפני ההתחברות.";

/** @deprecated Prefer EMAIL_VERIFICATION_RESEND_NEUTRAL_MESSAGE for resend UX. */
export const EMAIL_VERIFICATION_SENT_MESSAGE =
  "אם האימייל הזה ממתין לאימות, שלחנו אליו אימייל אימות חדש.";

export const EMAIL_VERIFICATION_RESEND_NEUTRAL_MESSAGE =
  "אם האימייל הזה ממתין לאימות, שלחנו אליו אימייל אימות חדש.";

export const EMAIL_VERIFICATION_RATE_LIMIT_MESSAGE =
  "חכו רגע לפני שמבקשים אימייל נוסף.";

export const EMAIL_VERIFICATION_FAILED_MESSAGE =
  "לא הצלחנו לשלוח אימייל אימות. נסו שוב.";

export const EMAIL_VERIFICATION_LINK_INVALID_MESSAGE =
  "קישור האימות לא תקין או שפג תוקפו. התחברו כדי לבקש קישור חדש, או צרו חשבון מחדש.";

export const ACCOUNT_ALREADY_EXISTS_MESSAGE =
  "כבר קיים חשבון עם האימייל הזה. אפשר פשוט להתחבר.";

type AuthErrorLike = {
  code?: string | null;
  message?: string | null;
  status?: number | null;
};

function messageOf(error: AuthErrorLike | null | undefined): string {
  return (error?.message ?? "").toLowerCase();
}

function codeOf(error: AuthErrorLike | null | undefined): string {
  return (error?.code ?? "").toLowerCase();
}

/** True when sign-in failed because the address is not confirmed yet. */
export function isEmailNotConfirmedError(
  error: AuthErrorLike | null | undefined,
): boolean {
  if (!error) {
    return false;
  }
  const code = codeOf(error);
  if (
    code === "email_not_confirmed" ||
    code === "email_not_confirmed_exception"
  ) {
    return true;
  }
  const message = messageOf(error);
  return (
    message.includes("email not confirmed") ||
    message.includes("email_not_confirmed") ||
    message.includes("confirm your email")
  );
}

/**
 * True only for explicit Auth errors that the account already exists.
 * Does not use obfuscated signUp success / empty identities.
 */
export function isExplicitAccountExistsError(
  error: AuthErrorLike | null | undefined,
): boolean {
  if (!error) {
    return false;
  }
  const code = codeOf(error);
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    code === "user_already_registered"
  ) {
    return true;
  }
  const message = messageOf(error);
  return (
    message.includes("user already registered") ||
    message.includes("already been registered") ||
    message === "email address already registered"
  );
}

/** True when Auth rate-limited a confirmation / resend request. */
export function isAuthRateLimitError(
  error: AuthErrorLike | null | undefined,
): boolean {
  if (!error) {
    return false;
  }
  const code = codeOf(error);
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    code === "too_many_requests"
  ) {
    return true;
  }
  if (error.status === 429) {
    return true;
  }
  const message = messageOf(error);
  return (
    message.includes("rate limit") ||
    message.includes("security purposes") ||
    message.includes("only request this after") ||
    message.includes("too many requests") ||
    message.includes("for security purposes")
  );
}

export function authCallbackEmailRedirectTo(origin: string): string {
  return `${origin.replace(/\/$/, "")}/auth/callback`;
}

export function mapResendVerificationError(
  error: AuthErrorLike | null | undefined,
): string {
  if (isAuthRateLimitError(error)) {
    return EMAIL_VERIFICATION_RATE_LIMIT_MESSAGE;
  }
  return EMAIL_VERIFICATION_FAILED_MESSAGE;
}
