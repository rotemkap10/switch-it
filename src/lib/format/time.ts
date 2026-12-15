export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("he-IL", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** Static relative phrasing; not a live-updating countdown. */
export function formatRelativeTime(value: string, now = Date.now()): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  const diffMs = date.getTime() - now;
  const absMinutes = Math.round(Math.abs(diffMs) / 60_000);

  if (absMinutes < 1) {
    return diffMs >= 0 ? "בעוד פחות מדקה" : "עכשיו";
  }

  if (absMinutes < 60) {
    return diffMs >= 0 ? `בעוד ${absMinutes} דק׳` : `לפני ${absMinutes} דק׳`;
  }

  const absHours = Math.round(absMinutes / 60);
  return diffMs >= 0 ? `בעוד ${absHours} שע׳` : `לפני ${absHours} שע׳`;
}
