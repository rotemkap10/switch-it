import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const config = readFileSync(path.join(root, "supabase/config.toml"), "utf8");

const TEMPLATES = [
  { kind: "confirmation", file: "supabase/templates/confirmation.html" },
  { kind: "recovery", file: "supabase/templates/recovery.html" },
] as const;

describe("auth email templates", () => {
  it.each(TEMPLATES)("$kind is wired into config.toml", ({ kind, file }) => {
    const section = config.split(`[auth.email.template.${kind}]`)[1]?.split("\n[")[0];

    expect(section).toBeDefined();
    expect(section).toMatch(/^subject = ".*[֐-׿].*"$/m);
    expect(section).toContain(`content_path = "./${file}"`);
    expect(existsSync(path.join(root, file))).toBe(true);
  });

  it.each(TEMPLATES)("$kind is right to left and links to the confirmation URL", ({ file }) => {
    const html = readFileSync(path.join(root, file), "utf8");

    expect(html).toContain('<html lang="he" dir="rtl">');
    expect(html).toContain('href="{{ .ConfirmationURL }}"');
    // Only fields Supabase fills in may appear inside {{ }}.
    const fields = [...html.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((match) => match[1]);
    expect(new Set(fields)).toEqual(new Set([".ConfirmationURL"]));
  });
});
