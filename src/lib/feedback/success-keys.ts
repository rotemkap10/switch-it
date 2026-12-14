/**
 * Allowlisted redirect feedback keys.
 * Never put arbitrary or sensitive text in the URL — only these keys.
 * Values may use a newline to separate title and supporting message.
 */
export const FEEDBACK_SUCCESS_KEYS = {
  "vehicle-added": "Vehicle added.",
  "vehicle-updated": "Vehicle updated.",
  "spot-published": "החניה פורסמה.",
  "handoff-started": "המסירה התחילה\nיש כמה דקות להשלים אותה.",
  "spot-cancelled": "החניה בוטלה\nהקרדיטים לא השתנו.",
  "handoff-cancelled-publisher":
    "החניה בוטלה\nהנהג קיבל הודעה. הקרדיטים לא השתנו.",
  "claim-created": "אתם בדרך.",
  "claim-cancelled":
    "ויתרתם על החניה\nמי שפרסם אותה קיבל הודעה. הקרדיטים לא השתנו.",
  "handoff-completed": "המסירה הושלמה\nירד קרדיט אחד.",
  "handoff-completed-publisher": "החניה נמסרה\nקיבלתם קרדיט אחד.",
  "handoff-expired":
    "זמן המסירה נגמר\nהקרדיטים לא השתנו.",
  "profile-updated": "Profile updated.",
} as const;

export type FeedbackSuccessKey = keyof typeof FEEDBACK_SUCCESS_KEYS;

export function isFeedbackSuccessKey(value: string): value is FeedbackSuccessKey {
  return Object.prototype.hasOwnProperty.call(FEEDBACK_SUCCESS_KEYS, value);
}

export function feedbackSuccessMessage(key: FeedbackSuccessKey): string {
  return FEEDBACK_SUCCESS_KEYS[key];
}

/** Append an allowlisted success key without leaking arbitrary messages. */
export function withFeedbackQuery(
  path: string,
  key: FeedbackSuccessKey,
): string {
  const [pathname, existingQuery = ""] = path.split("?");
  const params = new URLSearchParams(existingQuery);
  params.set("feedback", key);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
