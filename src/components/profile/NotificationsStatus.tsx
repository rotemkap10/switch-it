"use client";

import { useEffect, useState } from "react";

import {
  isNativePushEnabledForPlatform,
  isNativePushPlatform,
  nativePushPlatform,
} from "@/lib/push/is-native-push-platform";
import { checkNativePushPermission } from "@/lib/push/native-plugin";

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

export function NotificationsStatus() {
  const native = isNativePushPlatform();
  const enabled = isNativePushEnabledForPlatform();
  const platform = nativePushPlatform();
  const [label, setLabel] = useState(() => {
    if (!native) {
      return "רק באפליקציה";
    }
    if (!enabled) {
      return disabledPushLabel(platform);
    }
    return "בודקים…";
  });

  useEffect(() => {
    if (!native || !enabled) {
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
  }, [enabled, native]);

  const helper =
    native && !enabled
      ? disabledPushHelper(platform)
      : "התראות המסירה משתמשות בהרשאת ההתראות של המכשיר. אם סירבתם להרשאה, Switch It לא יכולה לבקש אותה שוב, ואפשר להפעיל אותה בהגדרות המכשיר.";

  return (
    <div data-testid="profile-notifications-status">
      <p className="text-sm font-medium text-foreground">התראות</p>
      <p className="mt-1 text-sm text-muted">{label}</p>
      <p className="mt-1 text-xs text-muted">{helper}</p>
    </div>
  );
}
