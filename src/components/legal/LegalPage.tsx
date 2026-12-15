import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/branding/Logo";
import { Card } from "@/components/ui/Card";
import { LegalLinks } from "@/components/legal/LegalLinks";
import { SUPPORT_EMAIL } from "@/lib/support";

/** Public page (no sign-in): privacy policy, terms, support. */
export function LegalPage({
  title,
  updatedAt,
  intro,
  children,
  testId,
}: {
  title: string;
  updatedAt?: string;
  intro?: ReactNode;
  children: ReactNode;
  testId: string;
}) {
  return (
    <main className="legal-page" data-testid={testId}>
      <Link href="/" className="legal-page__brand" aria-label="Switch It, לדף הבית">
        <Logo variant="auth" decorative />
      </Link>
      <header className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        {updatedAt ? (
          <p className="text-xs text-muted">עודכן לאחרונה: {updatedAt}</p>
        ) : null}
        {intro ? (
          <div className="mt-1 text-sm leading-6 text-muted">{intro}</div>
        ) : null}
      </header>
      {children}
      <footer className="flex flex-col items-center gap-2 pt-2">
        <LegalLinks />
        <p className="text-xs text-muted">
          שאלות? <SupportEmailLink />
        </p>
      </footer>
    </main>
  );
}

export function LegalSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Card className="help-card min-w-0">
      <h2 className="text-base font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <div className="legal-section__body mt-2 flex flex-col gap-2 text-sm leading-6 text-muted">
        {children}
      </div>
    </Card>
  );
}

export function SupportEmailLink() {
  return (
    <a
      href={`mailto:${SUPPORT_EMAIL}`}
      dir="ltr"
      className="font-medium text-accent-hover underline-offset-2 hover:underline"
    >
      {SUPPORT_EMAIL}
    </a>
  );
}
