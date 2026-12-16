// Syncs the native projects with the site the apps should load.
//
//   CAPACITOR_SERVER_URL=https://example.com node scripts/native-sync.mjs ios --release
//   CAPACITOR_SERVER_URL=http://192.168.1.20:3000 node scripts/native-sync.mjs android
//
// --release (store builds) requires an https URL that is not a Vercel preview
// or a local address. The URL can also live in .env.capacitor (git-ignored)
// as CAPACITOR_SERVER_URL=...
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const platform = args.find((arg) => arg === "ios" || arg === "android");
const release = args.includes("--release");

function fail(message) {
  console.error(`native-sync: ${message}`);
  process.exit(1);
}

if (!platform) {
  fail("usage: node scripts/native-sync.mjs <ios|android> [--release]");
}

let raw = process.env.CAPACITOR_SERVER_URL?.trim() ?? "";
const envFile = resolve(root, ".env.capacitor");
if (!raw && existsSync(envFile)) {
  const line = readFileSync(envFile, "utf8")
    .split("\n")
    .find((l) => l.trim().startsWith("CAPACITOR_SERVER_URL="));
  raw = line ? line.split("=").slice(1).join("=").trim() : "";
}
if (!raw) {
  fail("set CAPACITOR_SERVER_URL (or put it in .env.capacitor)");
}

let url;
try {
  url = new URL(raw);
} catch {
  fail(`not a URL: ${raw}`);
}

if (release) {
  const host = url.hostname;
  const local =
    host === "localhost" ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  if (url.protocol !== "https:" || local) {
    fail("a store build needs the public https address of the site");
  }
  if (host.endsWith(".vercel.app") && host.split(".")[0].includes("-git-")) {
    fail("that is a Vercel preview URL; use the production address");
  }
}

const origin = url.toString().replace(/\/$/, "");
writeFileSync(
  resolve(root, "native/web-placeholder/app-url.js"),
  `// Written by scripts/native-sync.mjs. Used by offline.html.\nwindow.SWITCH_IT_APP_URL = ${JSON.stringify(origin)};\n`,
);

console.log(`native-sync: ${platform} → ${origin}${release ? " (release)" : ""}`);
const result = spawnSync("npx", ["cap", "sync", platform], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, CAPACITOR_SERVER_URL: origin },
});
process.exit(result.status ?? 1);
