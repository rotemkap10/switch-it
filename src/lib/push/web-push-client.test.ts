import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { rpcMock, nativeMock, standaloneMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  nativeMock: vi.fn(() => false),
  standaloneMock: vi.fn(() => false),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ rpc: rpcMock }),
}));
vi.mock("@/lib/push/is-native-push-platform", () => ({
  isNativePushPlatform: () => nativeMock(),
}));
vi.mock("@/lib/pwa/install-state", () => ({
  isStandaloneDisplayMode: () => standaloneMock(),
}));

import {
  disableWebPushOnLogout,
  enableWebPush,
  getWebPushSupport,
  syncWebPushSubscription,
  urlBase64ToUint8Array,
} from "./web-push-client";

const KEY = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";

type FakeSubscription = {
  options: { applicationServerKey: ArrayBuffer | null };
  toJSON: () => PushSubscriptionJSON;
  unsubscribe: ReturnType<typeof vi.fn>;
};

function fakeSubscription(key: Uint8Array, endpoint = "https://fcm.googleapis.com/fcm/send/abc"): FakeSubscription {
  return {
    options: { applicationServerKey: key.slice().buffer },
    toJSON: () => ({ endpoint, keys: { p256dh: "p".repeat(87), auth: "a".repeat(22) } }),
    unsubscribe: vi.fn(async () => true),
  };
}

let existing: FakeSubscription | null;
const subscribe = vi.fn();
const requestPermission = vi.fn();
let permission: NotificationPermission;

function installBrowser(userAgent = "Mozilla/5.0 (Linux; Android 14) Chrome/131") {
  vi.stubGlobal("Notification", {
    get permission() {
      return permission;
    },
    requestPermission,
  });
  vi.stubGlobal("PushManager", function PushManager() {});
  Object.defineProperty(window.navigator, "userAgent", { value: userAgent, configurable: true });
  const registration = {
    pushManager: {
      getSubscription: vi.fn(async () => existing),
      subscribe,
    },
  };
  Object.defineProperty(window.navigator, "serviceWorker", {
    value: { ready: Promise.resolve(registration), getRegistration: async () => registration },
    configurable: true,
  });
}

describe("web push client", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY", KEY);
    nativeMock.mockReturnValue(false);
    standaloneMock.mockReturnValue(false);
    existing = null;
    permission = "default";
    rpcMock.mockReset().mockResolvedValue({ data: "id", error: null });
    subscribe.mockReset().mockImplementation(async () => fakeSubscription(urlBase64ToUint8Array(KEY)));
    requestPermission.mockReset();
    installBrowser();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is supported in a browser with the Push API and a key", () => {
    expect(getWebPushSupport()).toBe("supported");
  });

  it("is off without a key in the build and inside the native app", () => {
    vi.stubEnv("NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY", "");
    expect(getWebPushSupport()).toBe("not-configured");
    vi.stubEnv("NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY", KEY);
    nativeMock.mockReturnValue(true);
    expect(getWebPushSupport()).toBe("unsupported");
  });

  it("asks iPhone users in Safari to add the app to the Home Screen", () => {
    installBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari/604.1");
    expect(getWebPushSupport()).toBe("needs-home-screen");
    standaloneMock.mockReturnValue(true);
    expect(getWebPushSupport()).toBe("supported");
  });

  it("subscribes after permission and saves the subscription", async () => {
    requestPermission.mockImplementation(async () => {
      permission = "granted";
      return "granted";
    });
    await expect(enableWebPush()).resolves.toEqual({ permission: "granted", subscribed: true });
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(KEY),
    });
    expect(rpcMock).toHaveBeenCalledWith("upsert_web_push_subscription", {
      p_endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      p_p256dh: "p".repeat(87),
      p_auth: "a".repeat(22),
      p_device_install_id: expect.any(String),
    });
  });

  it("does not subscribe when the user refuses", async () => {
    requestPermission.mockResolvedValue("denied");
    await expect(enableWebPush()).resolves.toEqual({ permission: "denied", subscribed: false });
    expect(subscribe).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("reuses a subscription for the same key", async () => {
    permission = "granted";
    existing = fakeSubscription(urlBase64ToUint8Array(KEY));
    await expect(syncWebPushSubscription()).resolves.toBe(true);
    expect(subscribe).not.toHaveBeenCalled();
    expect(rpcMock).toHaveBeenCalledTimes(1);
  });

  it("replaces a subscription made with another key", async () => {
    permission = "granted";
    const old = fakeSubscription(new Uint8Array(65).fill(4));
    existing = old;
    await expect(syncWebPushSubscription()).resolves.toBe(true);
    expect(old.unsubscribe).toHaveBeenCalled();
    expect(subscribe).toHaveBeenCalled();
  });

  it("reports a failed save", async () => {
    permission = "granted";
    rpcMock.mockResolvedValue({ data: null, error: { message: "INVALID_SUBSCRIPTION" } });
    await expect(syncWebPushSubscription()).resolves.toBe(false);
  });

  it("turns the device off and unsubscribes on logout", async () => {
    const sub = fakeSubscription(urlBase64ToUint8Array(KEY));
    existing = sub;
    await disableWebPushOnLogout();
    expect(rpcMock).toHaveBeenCalledWith("disable_push_device", {
      p_device_install_id: expect.any(String),
    });
    expect(sub.unsubscribe).toHaveBeenCalled();
  });
});
