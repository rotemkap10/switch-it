import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PrivacyPage from "@/app/privacy/page";
import SupportPage from "@/app/support/page";
import TermsPage from "@/app/terms/page";
import { isProtectedPathForTests } from "@/lib/supabase/proxy";
import { SUPPORT_EMAIL } from "@/lib/support";

describe("privacy, terms and support pages", () => {
  it.each([
    ["privacy-page", PrivacyPage, "מדיניות פרטיות"],
    ["terms-page", TermsPage, "תנאי שימוש"],
    ["support-page", SupportPage, "תמיכה"],
  ] as const)("%s shows its title, the support address and the other pages", (testId, Page, title) => {
    render(<Page />);
    const page = screen.getByTestId(testId);
    expect(within(page).getByRole("heading", { level: 1 })).toHaveTextContent(title);
    const mail = within(page).getAllByRole("link", { name: SUPPORT_EMAIL })[0];
    expect(mail).toHaveAttribute("href", `mailto:${SUPPORT_EMAIL}`);
    const nav = within(page).getByRole("navigation", { name: "מידע משפטי ותמיכה" });
    expect(within(nav).getByRole("link", { name: "מדיניות פרטיות" })).toHaveAttribute("href", "/privacy");
    expect(within(nav).getByRole("link", { name: "תנאי שימוש" })).toHaveAttribute("href", "/terms");
    expect(within(nav).getByRole("link", { name: "תמיכה" })).toHaveAttribute("href", "/support");
  });

  it("names every outside service the app sends data to", () => {
    render(<PrivacyPage />);
    const text = screen.getByTestId("privacy-page").textContent ?? "";
    for (const service of ["Supabase", "Vercel", "MapTiler", "data.gov.il", "CarImages", "Waze"]) {
      expect(text).toContain(service);
    }
  });

  it("names the operator and the in-app deletion", () => {
    render(<PrivacyPage />);
    const privacy = screen.getByTestId("privacy-page").textContent ?? "";
    expect(privacy).toContain("Rotem Kaplan");
    expect(privacy).toContain("בתחתית מסך הפרופיל");
    render(<TermsPage />);
    expect(screen.getByTestId("terms-page").textContent).toContain("Rotem Kaplan");
  });

  it("stays reachable without signing in", () => {
    for (const path of ["/privacy", "/terms", "/support", "/account-deleted"]) {
      expect(isProtectedPathForTests(path)).toBe(false);
    }
  });
});
