"use client";

import { Button } from "@/components/ui/Button";

type HandoffPushPrepromptProps = {
  onEnable: () => void;
  onNotNow: () => void;
};

export function HandoffPushPreprompt({
  onEnable,
  onNotNow,
}: HandoffPushPrepromptProps) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/30 p-4 sm:items-center"
      data-testid="handoff-push-preprompt"
      role="dialog"
      aria-modal="true"
      aria-labelledby="handoff-push-preprompt-title"
    >
      <div className="w-full max-w-md rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
        <h2
          id="handoff-push-preprompt-title"
          className="text-lg font-semibold text-foreground"
        >
          עדכונים במהלך המסירה
        </h2>
        <p className="mt-2 text-sm text-muted">
          אשרו התראות כדי שנוכל לעדכן אתכם אם הנהג השני מבטל או מתקרב, או אם משהו משתנה בזמן שאתם ב-Waze.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onNotNow}>
            לא עכשיו
          </Button>
          <Button type="button" onClick={onEnable}>
            הפעלת התראות
          </Button>
        </div>
      </div>
    </div>
  );
}
