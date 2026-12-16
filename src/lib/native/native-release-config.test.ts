import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

const infoPlist = read("ios/App/App/Info.plist");
const pbxproj = read("ios/App/App.xcodeproj/project.pbxproj");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const gradle = read("android/app/build.gradle");
const capacitorConfig = read("capacitor.config.ts");

function plistString(key: string): string {
  const match = infoPlist.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`));
  return match?.[1] ?? "";
}

describe("native release configuration", () => {
  it("uses one app id on iOS, Android and Capacitor", () => {
    const appId = capacitorConfig.match(/appId: "([^"]+)"/)?.[1];
    expect(appId).toBeTruthy();
    expect(gradle).toContain(`applicationId "${appId}"`);
    expect(gradle).toContain(`namespace = "${appId}"`);
    const bundleIds = [...pbxproj.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]);
    expect(bundleIds.length).toBeGreaterThan(0);
    expect(new Set(bundleIds)).toEqual(new Set([appId]));
  });

  it("is an iPhone, portrait, Hebrew app with no unused permissions", () => {
    expect(pbxproj).not.toContain('TARGETED_DEVICE_FAMILY = "1,2"');
    expect(pbxproj).toContain("TARGETED_DEVICE_FAMILY = 1;");
    const orientations = infoPlist.match(
      /<key>UISupportedInterfaceOrientations<\/key>\s*<array>([\s\S]*?)<\/array>/,
    )?.[1];
    expect(orientations?.trim()).toBe("<string>UIInterfaceOrientationPortrait</string>");
    expect(plistString("CFBundleDevelopmentRegion")).toBe("he");
    expect(infoPlist).not.toContain("NSCameraUsageDescription");
    expect(infoPlist).toMatch(/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
    expect(manifest).toContain('android:screenOrientation="portrait"');
  });

  it("explains location use in Hebrew, and background use only during a handoff", () => {
    expect(plistString("NSLocationWhenInUseUsageDescription")).toContain("חניות לידכם");
    for (const key of ["NSLocationAlwaysAndWhenInUseUsageDescription", "NSLocationAlwaysUsageDescription"]) {
      expect(plistString(key)).toContain("רק במהלך מסירה פעילה");
    }
    expect(infoPlist).toMatch(/<key>UIBackgroundModes<\/key>\s*<array>\s*<string>location<\/string>/);
    // Android keeps the foreground service and never asks for background location.
    expect(manifest).not.toContain("ACCESS_BACKGROUND_LOCATION");
    expect(manifest).toContain("FOREGROUND_SERVICE_LOCATION");
  });

  it("ships a privacy manifest in the app bundle", () => {
    const privacy = read("ios/App/App/PrivacyInfo.xcprivacy");
    expect(privacy).toMatch(/<key>NSPrivacyTracking<\/key>\s*<false\/>/);
    expect(privacy).toContain("NSPrivacyCollectedDataTypePreciseLocation");
    expect(privacy).toContain("NSPrivacyAccessedAPICategoryUserDefaults");
    expect(privacy).toContain("CA92.1");
    expect(pbxproj).toMatch(/\/\* PrivacyInfo\.xcprivacy in Resources \*\/,\s*\);/);
  });

  it("keeps login data out of Android backups and signs releases from a local file", () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(gradle).toContain("rootProject.file('keystore.properties')");
    expect(gradle).toContain("signingConfig signingConfigs.release");
    expect(read(".gitignore")).toContain("android/keystore.properties");
  });

  it("shows a Hebrew offline page when the site cannot load", () => {
    expect(capacitorConfig).toContain('errorPath: "offline.html"');
    const offline = read("native/web-placeholder/offline.html");
    expect(offline).toContain('dir="rtl"');
    expect(offline).toContain("אין חיבור לאינטרנט");
    expect(offline).toContain('src="app-url.js"');
  });
});

describe("scripts/native-sync.mjs", () => {
  function run(url: string | undefined, ...args: string[]) {
    return spawnSync("node", ["scripts/native-sync.mjs", ...args], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, CAPACITOR_SERVER_URL: url ?? "" },
    });
  }

  it.each([
    ["http://localhost:3000", "public https address"],
    ["https://192.168.1.20:3000", "public https address"],
    ["https://switch-it-git-main-team.vercel.app", "preview URL"],
    ["not a url", "not a URL"],
  ])("refuses a store build for %s", (url, message) => {
    const result = run(url, "ios", "--release");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  });

  it("needs a platform", () => {
    const result = run("https://example.com");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("usage");
  });
});
