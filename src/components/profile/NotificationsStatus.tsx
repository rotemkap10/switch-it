"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import {
  isNativePushEnabledForPlatform,
  isNativePushPlatform,
  nativePushPlatform,
} from "@/lib/push/is-native-push-platform";
import { checkNativePushPermission } from "@/lib/push/native-plugin";
import {
  enableWebPush,
  getWebPushPermission,
  getWebPushSupport,
} from "@/lib/push/web-push-client";

function disabledPushLabel(platform: "ios" | "android" | null): string {
  if (platform === "android") {
    return "עדיין לא זמין באנדרואיד";
  }
  if (platform === "ios") {
    return "לא זמין בגרסת ה-iOS הזו";
  }
  return "לא זמין בגרסה הזו";
}

function disabledPushHelper(platform: "ios" | "android" | null): string {
  if (platform === "android") {
    return "התראות המסירה כבויות עד שיוגדר Firebase Cloud Messaging בגרסת האנדרואיד הזו.";
  }
  if (platform === "ios") {
    return "התראות המסירה לא כלולות בגרסת הפיתוח הזו של iOS.";
  }
  return "התראות המסירה לא זמינות בגרסה הזו.";
}

const WEB_EVENTS_HELPER =
  "נעדכן אתכם כשנהג תופס את החניה שלכם, מתקרב או מבטל, כשהזמן עומד להיגמר וכשהמסירה מסתיימת.";

type WebState =
  | "checking"
  | "prompt"
  | "granted"
  | "granted-not-saved"
  | "denied"
  | "needs-home-screen"
  | "unsupported"
  | "not-configured";

const WEB_COPY: Record<WebState, { label: string; helper: string }> = {
  checking: { label: "בודקים…", helper: "" },
  prompt: { label: "כבויות", helper: WEB_EVENTS_HELPER },
  granted: { label: "פעילות", helper: WEB_EVENTS_HELPER },
  "granted-not-saved": {
    label: "לא הצלחנו להפעיל",
    helper: "רעננו את הדף ונסו שוב.",
  },
  denied: {
    label: "חסומות בדפדפן",
    helper: "כדי להפעיל אותן, אפשרו התראות לאתר הזה בהגדרות הדפדפן.",
  },
  "needs-home-screen": {
    label: "צריך להוסיף למסך הבית",
    helper:
      "באייפון התראות עובדות רק כש-Switch It פתוחה ממסך הבית. בספארי לוחצים על כפתור השיתוף, בוחרים ״הוספה למסך הבית״, ופותחים את Switch It מהאייקון החדש.",
  },
  unsupported: {
    label: "הדפדפן הזה לא תומך בהתראות",
    helper:
      "אפשר לקבל התראות ב-Chrome באנדרואיד ובמחשב, או באייפון אחרי הוספה למסך הבית.",
  },
  "not-configured": { label: "לא זמין בגרסה הזו", helper: "" },
};

function NativeNotificationsStatus() {
  const enabled = isNativePushEnabledForPlatform();
  const platform = nativePushPlatform();
  const [label, setLabel] = useState(() =>
    enabled ? "בודקים…" : disabledPushLabel(platform),
  );

  useEffect(() => {
    if (!enabled) {
      return;
    }
    void checkNativePushPermission().then((status) => {
      if (status === "granted") {
        setLabel("פעילות");
        return;
      }
      if (status === "denied") {
        setLabel("כבויות. אפשר להפעיל אותן בהגדרות המכשיר");
        return;
      }
      setLabel("עדיין לא הופעלו");
    });
  }, [enabled]);

  const helper = !enabled
    ? disabledPushHelper(platform)
    : "התראות המסירה משתמשות בהרשאת ההתראות של המכשיר. אם סירבתם להרשאה, Switch It לא יכולה לבקש אותה שוב, ואפשר להפעיל אותה בהגדרות המכשיר.";

  return (
    <div data-testid="profile-notifications-status">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}

function WebNotificationsStatus() {
  const [state, setState] = useState<WebState>("checking");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void (async () => {
      const support = getWebPushSupport();
      setState(support === "supported" ? getWebPushPermission() : support);
    })();
  }, []);

  async function onEnable() {
    setPending(true);
    const result = await enableWebPush();
    setPending(false);
    if (result.permission === "granted") {
      setState(result.subscribed ? "granted" : "granted-not-saved");
      return;
    }
    setState(result.permission);
  }

  const copy = WEB_COPY[state];

  return (
    <div data-testid="profile-notifications-status" data-state={state}>
      <p className="text-sm font-medium text-foreground">{copy.label}</p>
      {copy.helper ? (
        <p className="mt-1 text-xs text-muted">{copy.helper}</p>
      ) : null}
      {state === "prompt" || state === "granted-not-saved" ? (
        <div className="mt-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => void onEnable()}
            loading={pending}
            disabled={pending}
            data-testid="enable-web-push"
          >
            הפעלת התראות
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function NotificationsStatus() {
  return isNativePushPlatform() ? (
    <NativeNotificationsStatus />
  ) : (
    <WebNotificationsStatus />
  );
}
