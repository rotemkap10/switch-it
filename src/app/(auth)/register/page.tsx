import Link from "next/link";

import { RegisterForm } from "@/components/auth/RegisterForm";
import { AuthBrand } from "@/components/brand/AuthBrand";
import { InitialShellReadyMarker } from "@/components/shell/InitialShellReadyMarker";

export default function RegisterPage() {
  return (
    <main className="auth-page motion-page-enter" data-testid="register-page">
      <InitialShellReadyMarker />
      <AuthBrand />
      <div className="auth-page-header">
        <p className="auth-step-label">שלב 1 מתוך 2</p>
        <h1 className="auth-page-title">יצירת חשבון</h1>
        <p className="auth-page-helper">
          את פרטי הרכב תוסיפו בשלב הבא.
        </p>
      </div>
      <div className="mobile-form-surface">
        <RegisterForm />
      </div>
      <p className="auth-secondary-link" data-testid="register-legal-consent">
        ביצירת חשבון אתם מסכימים ל
        <Link
          href="/terms"
          className="font-medium text-accent-hover underline-offset-2 hover:underline"
        >
          תנאי השימוש
        </Link>{" "}
        ול
        <Link
          href="/privacy"
          className="font-medium text-accent-hover underline-offset-2 hover:underline"
        >
          מדיניות הפרטיות
        </Link>
        .
      </p>
      <p className="auth-secondary-link">
        כבר נרשמתם?{" "}
        <Link
          href="/login"
          className="font-medium text-accent-hover underline-offset-2 hover:underline"
        >
          התחברות
        </Link>
      </p>
    </main>
  );
}
