"use client";

import { stopHandoffTrackingBestEffort } from "@/lib/location/handoff-location-service";
import { disableCurrentPushDevice } from "@/lib/push/register-device";
import { isNativePushEnabledForPlatform } from "@/lib/push/is-native-push-platform";
import { disableWebPushOnLogout } from "@/lib/push/web-push-client";

/** Call from logout forms before the server action runs. */
export function onLogoutSubmit(): void {
  void stopHandoffTrackingBestEffort("logout");
  if (isNativePushEnabledForPlatform()) {
    void disableCurrentPushDevice();
  } else {
    void disableWebPushOnLogout();
  }
}
