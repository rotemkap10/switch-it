import { createClient } from "@/lib/supabase/client";
import { getOrCreateDeviceInstallId } from "@/lib/push/device-install-id";
import { isNativePushPlatform } from "@/lib/push/is-native-push-platform";
import { logPush } from "@/lib/push/log-push";
import { isStandaloneDisplayMode } from "@/lib/pwa/install-state";

/**
 * Web Push in the browser and the installed PWA. The service worker
 * (public/sw.js) shows the notifications; this module asks for permission and
 * stores the subscription with upsert_web_push_subscription.
 */

export type WebPushSupport =
  /** Can subscribe here. */
  | "supported"
  /** iPhone/iPad in Safari: only an app added to the Home Screen gets push. */
  | "needs-home-screen"
  /** Browser without Push API, or a native shell (it uses native push). */
  | "unsupported"
  /** No VAPID public key in this build. */
  | "not-configured";

export type WebPushPermission = "prompt" | "granted" | "denied";

export function webPushPublicKey(): string {
  return process.env.NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY ?? "";
}

function isAppleMobile(): boolean {
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

export function getWebPushSupport(): WebPushSupport {
  if (typeof window === "undefined" || isNativePushPlatform()) {
    return "unsupported";
  }
  if (!webPushPublicKey()) {
    return "not-configured";
  }
  const hasApi =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  if (isAppleMobile() && !isStandaloneDisplayMode()) {
    return "needs-home-screen";
  }
  return hasApi ? "supported" : "unsupported";
}

export function getWebPushPermission(): WebPushPermission {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "denied";
  }
  if (Notification.permission === "granted") {
    return "granted";
  }
  if (Notification.permission === "denied") {
    return "denied";
  }
  return "prompt";
}

export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function sameKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) {
    return false;
  }
  const left = new Uint8Array(a);
  return left.length === b.length && left.every((byte, i) => byte === b[i]);
}

const READY_TIMEOUT_MS = 10_000;

async function serviceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  const timeout = new Promise<null>((resolve) =>
    setTimeout(() => resolve(null), READY_TIMEOUT_MS),
  );
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

/**
 * Makes sure this browser has a subscription for our key and that the
 * server has it. Call only when permission is granted.
 */
export async function syncWebPushSubscription(): Promise<boolean> {
  if (getWebPushSupport() !== "supported" || getWebPushPermission() !== "granted") {
    return false;
  }
  const registration = await serviceWorkerRegistration();
  if (!registration) {
    logPush("web push: service worker not ready");
    return false;
  }

  const applicationServerKey = urlBase64ToUint8Array(webPushPublicKey());
  let subscription = await registration.pushManager.getSubscription();
  if (
    subscription &&
    !sameKey(subscription.options.applicationServerKey, applicationServerKey)
  ) {
    await subscription.unsubscribe().catch(() => false);
    subscription = null;
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  const json = subscription.toJSON();
  const { error } = await createClient().rpc("upsert_web_push_subscription", {
    p_endpoint: json.endpoint ?? "",
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
    p_device_install_id: getOrCreateDeviceInstallId(),
  });
  if (error) {
    logPush("web push: saving subscription failed", { message: error.message });
    return false;
  }
  logPush("web push: subscription saved");
  return true;
}

/**
 * Asks the browser for permission (call from a tap) and subscribes when
 * granted.
 */
export async function enableWebPush(): Promise<{
  permission: WebPushPermission;
  subscribed: boolean;
}> {
  if (getWebPushSupport() !== "supported") {
    return { permission: "denied", subscribed: false };
  }
  let result: NotificationPermission;
  try {
    result = await Notification.requestPermission();
  } catch {
    return { permission: getWebPushPermission(), subscribed: false };
  }
  if (result === "granted") {
    const subscribed = await syncWebPushSubscription().catch(() => false);
    return { permission: "granted", subscribed };
  }
  return { permission: result === "denied" ? "denied" : "prompt", subscribed: false };
}

/** On logout: stop this browser receiving the previous account's handoffs. */
export async function disableWebPushOnLogout(): Promise<void> {
  if (getWebPushSupport() !== "supported") {
    return;
  }
  try {
    await createClient().rpc("disable_push_device", {
      p_device_install_id: getOrCreateDeviceInstallId(),
    });
  } catch {
    // The server also drops the row when the subscription stops working.
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    await subscription?.unsubscribe();
  } catch {
    // ignore
  }
}
