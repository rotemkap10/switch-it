export const HANDOFF_PUSH_COPY: Record<
  string,
  { title: string; body: string }
> = {
  spot_cancelled: {
    title: "המסירה בוטלה",
    body: "מי שפרסם את החניה ביטל. אפשר להפסיק את הניווט.",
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

export const DRIVER_NEARBY_PUSH_METERS = 150;
