import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HelpSafetyContent } from "@/components/help/HelpSafetyContent";

function source(relativePath: string) {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

describe("HelpSafetyContent", () => {
  it("covers current timing, verification, and credit rules", () => {
    render(<HelpSafetyContent />);

    const page = screen.getByTestId("help-safety-page");
    expect(page.className).toContain("help-page");
    expect(source("src/app/globals.css")).toMatch(
      /\.help-page\s*\{[^}]*overflow-x:\s*hidden/s,
    );

    expect(screen.getByTestId("help-section-how")).toHaveTextContent(
      "שיתוף",
    );
    expect(screen.getByTestId("help-section-how")).toHaveTextContent(
      "ניווט לחניה",
    );
    expect(screen.getByTestId("help-section-how")).toHaveTextContent(
      "Waze",
    );
    expect(screen.getByTestId("help-section-timing")).toHaveTextContent(
      "עכשיו עד 10 דקות",
    );
    expect(screen.getByTestId("help-section-timing")).toHaveTextContent(
      "3 דקות",
    );
    expect(screen.getByTestId("help-section-timing")).toHaveTextContent(
      "יוצאים עכשיו",
    );
    expect(screen.getByTestId("help-section-timing")).toHaveTextContent(
      "להמתין עוד 2 דק׳",
    );
    expect(screen.getByTestId("help-section-timing")).toHaveTextContent(
      "עד 5 דקות",
    );
    expect(screen.getByTestId("help-section-complete")).toHaveTextContent(
      "איור כללי",
    );
    expect(screen.getByTestId("help-section-complete")).toHaveTextContent(
      "2 הספרות האחרונות",
    );
    expect(screen.getByTestId("help-section-complete")).toHaveTextContent(
      "אישור המסירה",
    );
    expect(screen.getByTestId("help-section-complete")).toHaveTextContent(
      "מוצגים חלקית",
    );
    expect(screen.getByTestId("help-section-credits")).toHaveTextContent(
      "לא עולה קרדיט",
    );
    expect(screen.getByTestId("help-section-credits")).toHaveTextContent(
      "ויתור על החניה",
    );
    expect(screen.getByTestId("help-section-safety")).toHaveTextContent(
      "לא שומרת",
    );
  });

  it("does not mention retired verification or photo-upload copy", () => {
    const { container } = render(<HelpSafetyContent />);
    const text = container.textContent ?? "";

    expect(text).not.toMatch(/5-digit/i);
    expect(text).not.toMatch(/verification code/i);
    expect(text).not.toMatch(/uploaded vehicle/i);
    expect(text).not.toMatch(/upload.*photo/i);
    expect(text).not.toMatch(/2-minute initial/i);
  });
});

describe("Help & Safety route wiring", () => {
  it("uses the authenticated shell, centered title, and branded page loader", () => {
    const page = source("src/app/help/page.tsx");
    const loading = source("src/app/help/loading.tsx");
    const profile = source("src/app/profile/page.tsx");
    const proxy = source("src/lib/supabase/proxy.ts");

    expect(page).toContain("<AuthenticatedShell");
    expect(page).toContain('title="עזרה ובטיחות"');
    expect(page).toContain('headerAlign="center"');
    expect(page).toContain('vehicleAccess="allow-incomplete"');
    expect(page).not.toContain("<AppNav");
    expect(loading).toContain("PageRouteLoadingChrome");
    expect(loading).toContain("help-loading-shell");
    expect(profile).not.toContain("ProfileHelpLink");
    expect(profile).not.toContain("Help & Safety");
    expect(profile).not.toContain("עזרה ובטיחות");
    expect(source("src/components/layout/ProfileMenu.tsx")).toContain(
      "עזרה ובטיחות",
    );
    expect(source("src/components/layout/ProfileMenu.tsx")).not.toContain(
      "HelpInfoIcon",
    );
    expect(proxy).toContain('"/help"');
  });
});
