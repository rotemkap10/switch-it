import type { CapacitorConfig } from "@capacitor/cli";

/** Keep aligned with src/lib/pwa/brand-colors.ts PWA_BACKGROUND_COLOR */
const NATIVE_SPLASH_BACKGROUND = "#dff4ff";

/**
 * The iOS and Android apps load the hosted Next.js site (Vercel) in a
 * WebView and add native background location and push. Server Actions need
 * a server, so the site cannot be bundled into the app; UI changes ship with
 * a web deploy, without a new store build.
 *
 * The site URL comes from CAPACITOR_SERVER_URL at sync time. Use
 * `npm run native:release:ios` / `native:release:android` for store builds:
 * they refuse to sync without an https URL. Without the variable (plain
 * `npx cap sync`) the app shows native/web-placeholder/index.html.
 *
 * native/web-placeholder/offline.html is shown when the site cannot load.
 */

function appServerFromEnv():
  | {
      url: string;
      cleartext: boolean;
      allowNavigation: string[];
      errorPath: string;
    }
  | undefined {
  const raw = process.env.CAPACITOR_SERVER_URL?.trim();
  if (!raw) {
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(
      `CAPACITOR_SERVER_URL must be a valid URL (got ${JSON.stringify(raw)})`,
    );
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("CAPACITOR_SERVER_URL must be an http(s) URL");
  }

  return {
    url: parsed.toString().replace(/\/$/, ""),
    cleartext: parsed.protocol === "http:",
    allowNavigation: [parsed.hostname],
    errorPath: "offline.html",
  };
}

const appServer = appServerFromEnv();

const config: CapacitorConfig = {
  appId: "il.ac.runi.switchit",
  appName: "Switch It",
  webDir: "native/web-placeholder",
  ...(appServer ? { server: appServer } : {}),
  plugins: {
    SplashScreen: {
      /**
       * MUST be > 0. Capacitor iOS `showOnLaunch()` returns early when this is 0
       * and never attaches the LaunchScreen overlay — causing a blank #dff4ff
       * WebView gap between the system LaunchScreen and the HTML boot splash.
       * With launchAutoHide:false the overlay stays until SplashScreen.hide().
       */
      launchShowDuration: 500,
      launchAutoHide: false,
      backgroundColor: NATIVE_SPLASH_BACKGROUND,
      androidSplashResourceName: "splash",
      showSpinner: false,
    },
    /**
     * iOS: WebView must not draw under the system status bar.
     * Style LIGHT = dark icons/text for Switch It's light chrome.
     * Android overlays behavior is left to the platform (no iOS-style gap).
     */
    StatusBar: {
      overlaysWebView: false,
      style: "LIGHT",
      backgroundColor: NATIVE_SPLASH_BACKGROUND,
    },
    PushNotifications: {
      // Foreground: Realtime is primary. Background/killed still show alerts.
      presentationOptions: ["badge", "sound"],
    },
  },
  ios: {
    backgroundColor: NATIVE_SPLASH_BACKGROUND,
  },
  android: {
    backgroundColor: NATIVE_SPLASH_BACKGROUND,
    /**
     * SplashScreen.launchAutoHide stays false for continuity with iOS; Android
     * MainActivity adds a 10s native failsafe hide if JS never boots.
     */
  },
};

export default config;
