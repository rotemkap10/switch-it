import Link from "next/link";

import { LEGAL_LINKS } from "@/lib/legal";

export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav
      aria-label="מידע משפטי ותמיכה"
      className={["flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs", className]
        .filter(Boolean)
        .join(" ")}
    >
      {LEGAL_LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="text-muted underline-offset-2 hover:text-foreground hover:underline"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
