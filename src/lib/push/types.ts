export const HANDOFF_PUSH_TYPES = [
  "spot_cancelled",
  "driver_claimed",
  "seeker_cancelled",
  "handoff_expiring_soon",
  "driver_nearby",
  "handoff_completed",
] as const;

export type HandoffPushType = (typeof HANDOFF_PUSH_TYPES)[number];

export type HandoffPushRecipientRole = "seeker" | "publisher";

export const HANDOFF_PUSH_COPY: Record<
  HandoffPushType,
  { title: string; body: string }
> = {
  spot_cancelled: {
    title: "החניה כבר לא זמינה",
    body: "אפשר להפסיק את הניווט ולחפש חניה אחרת.",
  },
  driver_claimed: {
    title: "נהג בדרך אליכם",
    body: "נהג תפס את החניה שלכם והוא בדרך.",
  },
  seeker_cancelled: {
    title: "הנהג ביטל",
    body: "הנהג כבר לא מגיע. החניה שלכם זמינה שוב.",
  },
  handoff_expiring_soon: {
    title: "המסירה עומדת להסתיים",
    body: "נשאר מעט זמן להשלים את המסירה.",
  },
  driver_nearby: {
    title: "הנהג כמעט הגיע",
    body: "הנהג מתקרב לחניה שלכם.",
  },
  handoff_completed: {
    title: "המסירה הושלמה",
    body: "מסירת החניה הושלמה בהצלחה.",
  },
};

/** Straight-line nearby threshold for driver_nearby push. Not a route API. */
export const DRIVER_NEARBY_PUSH_METERS = 150;

export function isHandoffPushType(value: unknown): value is HandoffPushType {
  return (
    typeof value === "string" &&
    (HANDOFF_PUSH_TYPES as readonly string[]).includes(value)
  );
}

export function isTerminalHandoffPushType(type: HandoffPushType): boolean {
  return (
    type === "spot_cancelled" ||
    type === "seeker_cancelled" ||
    type === "handoff_completed"
  );
}
