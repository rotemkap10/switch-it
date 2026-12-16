import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "החשבון נמחק",
};

/** Shown after in-app account deletion. Public: the session is gone. */
export default function AccountDeletedPage() {
  return (
    <LegalPage
      title="החשבון נמחק"
      testId="account-deleted-page"
      intro={
        <>
          <p>מחקנו את החשבון ואת פרטי הרכב. תודה שהשתמשתם בשירות.</p>
          <p className="mt-3">
            <Link
              href="/"
              className="font-medium text-accent-hover underline-offset-2 hover:underline"
            >
              לדף הבית
            </Link>
          </p>
        </>
      }
    >
      {null}
    </LegalPage>
  );
}
