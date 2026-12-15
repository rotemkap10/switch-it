import { scrubText } from "@/lib/monitoring/scrub";
import { SUPPORT_EMAIL } from "@/lib/support";

export const GENERIC_APP_ERROR =
  "משהו השתבש. נסו שוב." as const;

export const NETWORK_APP_ERROR =
  "אין חיבור לשרת. בדקו את הרשת ונסו שוב." as const;

/**
 * Canonical friendly messages for stable application / RPC error codes.
 * Never expose raw Supabase, SQL, UUIDs, or status enums to the UI.
 */
export const APP_ERROR_MESSAGES = {
  VEHICLE_PROFILE_REQUIRED: "הוסיפו את פרטי הרכב כדי להמשיך.",
  VEHICLE_NOT_VERIFIED:
    "צריך לאמת את הרכב לפני שממשיכים. אפשר לעשות את זה בפרופיל.",
  PLATE_NOT_FOUND: `לא מצאנו את מספר הרכב במאגר משרד התחבורה. בדקו את המספר. אם הוא נכון, כתבו לנו: ${SUPPORT_EMAIL}`,
  VIN_MISMATCH:
    "מספר השלדה לא תואם את מספר הרכב. בדקו את 4 התווים האחרונים ברישיון הרכב.",
  PLATE_TAKEN: `מספר הרכב הזה כבר רשום בחשבון אחר. אם זה הרכב שלכם, כתבו לנו ונבדוק: ${SUPPORT_EMAIL}`,
  VERIFY_RATE_LIMITED: "יותר מדי ניסיונות אימות. נסו שוב בעוד שעה.",
  REGISTRY_UNAVAILABLE:
    "מאגר משרד התחבורה לא זמין כרגע. נסו שוב בעוד כמה דקות.",
  PAIR_LIMIT_REACHED:
    "כבר הייתה ביניכם מסירה השבוע. אפשר לתפוס חניה מאותו נהג פעם בשבוע.",
  SEEKER_NOT_NEARBY:
    "הנהג שתפס את החניה עוד לא לידה. אפשר לאשר כשהוא מגיע.",
  SEEKER_LOCATION_UNKNOWN:
    "אין לנו מיקום עדכני של הנהג שתפס את החניה. בקשו ממנו לפתוח את Switch It ונסו שוב.",
  SPOT_UNAVAILABLE: "נהג אחר תפס עכשיו את החניה.",
  SPOT_NOT_FOUND: "החניה כבר לא זמינה.",
  SPOT_EXPIRED: "החניה כבר לא זמינה.",
  SELF_CLAIM: "אי אפשר לתפוס חניה שפרסמתם בעצמכם.",
  ACTIVE_CLAIM_EXISTS: "כבר תפסתם חניה אחרת.",
  OPEN_SPOT_EXISTS: "כבר יש לכם חניה פעילה.",
  INSUFFICIENT_CREDITS:
    "למסירה הזו צריך קרדיט אחד.",
  CLAIM_TOO_FAR:
    "אפשר לתפוס חניה רק במרחק של עד 1.5 ק״מ ממנה.",
  LOCATION_REQUIRED: "צריך לשתף מיקום במהלך המסירה.",
  INVALID_PLATE_DIGITS: "הספרות לא מתאימות.",
  INVALID_HANDOFF_CODE: "הספרות לא מתאימות.",
  HANDOFF_TEMPORARILY_LOCKED:
    "יותר מדי ניסיונות שגויים. נסו שוב בעוד רגע.",
  HANDOFF_UNAVAILABLE: "כבר אי אפשר להשלים את המסירה.",
  HANDOFF_NOT_READY: "אפשר להאריך את ההמתנה רק אחרי שהמסירה התחילה.",
  HANDOFF_NOT_STARTED: "המסירה עוד לא התחילה.",
  CLAIM_EXPIRED: "כבר אי אפשר להשלים את המסירה.",
  CLAIM_NOT_ACTIVE: "כבר אי אפשר להשלים את המסירה.",
  CLAIM_NOT_FOUND: "כבר אי אפשר להשלים את המסירה.",
  NOT_SEEKER: "רק מי שתפס את החניה יכול לנהל את המסירה.",
  NOT_OWNER: "רק מי שפרסם את החניה יכול לנהל אותה.",
  NOT_HANDOFF_PARTICIPANT: "המסירה כבר לא זמינה.",
  SPOT_NOT_CANCELLABLE: "כבר אי אפשר לבטל את החניה.",
  INVALID_CANCEL_REASON: "בחרו סיבה כדי להמשיך.",
  ALREADY_RELEASED_THIS_SPOT: "כבר ויתרתם על החניה הזו.",
  NOT_AUTHENTICATED: "פג תוקף ההתחברות. התחברו שוב.",
  ACCOUNT_HAS_OPEN_HANDOFF:
    "יש לכם חניה פתוחה או מסירה פעילה. בטלו אותה ואז מחקו את החשבון.",
  ACCOUNT_DELETE_FAILED: `לא הצלחנו למחוק את החשבון. נסו שוב, ואם זה לא עובד כתבו לנו: ${SUPPORT_EMAIL}`,
  PROFILE_NOT_FOUND: GENERIC_APP_ERROR,
  INCONSISTENT_COMPLETION_STATE: GENERIC_APP_ERROR,
  INCONSISTENT_STATE: GENERIC_APP_ERROR,
  NETWORK: NETWORK_APP_ERROR,
  APP_UPDATED: "Switch It התעדכנה. טענו את הדף מחדש ונסו שוב.",
} as const;

/** Optional secondary line for claim-distance UX (not an RPC error code). */
export const CLAIM_TOO_FAR_HINT =
  "התקרבו לחניה ונסו שוב." as const;

export type AppErrorCode = keyof typeof APP_ERROR_MESSAGES;

/** Codes that should stay next to the handoff input — not toasted. */
export const INLINE_HANDOFF_ERROR_CODES: ReadonlySet<string> = new Set([
  "INVALID_PLATE_DIGITS",
  "INVALID_HANDOFF_CODE",
  "HANDOFF_TEMPORARILY_LOCKED",
  "SEEKER_NOT_NEARBY",
  "SEEKER_LOCATION_UNKNOWN",
]);

const KNOWN_CODES = Object.keys(APP_ERROR_MESSAGES) as AppErrorCode[];

export type AppErrorLike = {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
};

export type MappedAppError = {
  code: AppErrorCode | "UNKNOWN";
  message: string;
};

function haystackFromError(error: AppErrorLike): string {
  return [error.message, error.details, error.hint].filter(Boolean).join(" ");
}

export function findAppErrorCode(haystack: string): AppErrorCode | null {
  for (const code of KNOWN_CODES) {
    if (haystack.includes(code)) {
      return code;
    }
  }
  return null;
}

export function isNetworkishFailure(error: AppErrorLike | null | undefined): boolean {
  if (!error) {
    return false;
  }
  const haystack = haystackFromError(error).toLowerCase();
  return (
    haystack.includes("fetch failed") ||
    haystack.includes("network") ||
    haystack.includes("failed to fetch") ||
    haystack.includes("load failed") ||
    error.code === "ECONNREFUSED" ||
    error.code === "ETIMEDOUT"
  );
}

/**
 * Map a PostgREST / RPC error (or code string) to a safe user-facing message.
 * Never returns raw database text.
 */
export function mapAppError(
  error: AppErrorLike | string | null | undefined,
  fallback: string = GENERIC_APP_ERROR,
): MappedAppError {
  if (!error) {
    return { code: "UNKNOWN", message: fallback };
  }

  if (typeof error === "string") {
    if (error in APP_ERROR_MESSAGES) {
      const code = error as AppErrorCode;
      return { code, message: APP_ERROR_MESSAGES[code] };
    }
    const fromHaystack = findAppErrorCode(error);
    if (fromHaystack) {
      return {
        code: fromHaystack,
        message: APP_ERROR_MESSAGES[fromHaystack],
      };
    }
    return { code: "UNKNOWN", message: fallback };
  }

  if (isNetworkishFailure(error)) {
    return { code: "NETWORK", message: APP_ERROR_MESSAGES.NETWORK };
  }

  const haystack = haystackFromError(error);

  if (error.code === "23505") {
    if (haystack.includes("claims_one_active_per_spot")) {
      return {
        code: "SPOT_UNAVAILABLE",
        message: APP_ERROR_MESSAGES.SPOT_UNAVAILABLE,
      };
    }
    if (haystack.includes("claims_one_active_per_seeker")) {
      return {
        code: "ACTIVE_CLAIM_EXISTS",
        message: APP_ERROR_MESSAGES.ACTIVE_CLAIM_EXISTS,
      };
    }
    if (haystack.includes("parking_spots") || haystack.includes("one_open")) {
      return {
        code: "OPEN_SPOT_EXISTS",
        message: APP_ERROR_MESSAGES.OPEN_SPOT_EXISTS,
      };
    }
    if (
      haystack.includes("credit_tx_one_debit_per_claim") ||
      haystack.includes("credit_tx_one_credit_per_claim")
    ) {
      return {
        code: "INCONSISTENT_COMPLETION_STATE",
        message: APP_ERROR_MESSAGES.INCONSISTENT_COMPLETION_STATE,
      };
    }
  }

  const matched = findAppErrorCode(haystack);
  if (matched) {
    return { code: matched, message: APP_ERROR_MESSAGES[matched] };
  }

  // The user sees only the fallback, so this is the one record of the cause.
  console.error("[switch-it] unmapped error", {
    code: error.code ?? null,
    message: scrubText(error.message),
  });
  return { code: "UNKNOWN", message: fallback };
}

export function appErrorMessage(
  error: AppErrorLike | string | null | undefined,
  fallback: string = GENERIC_APP_ERROR,
): string {
  return mapAppError(error, fallback).message;
}
