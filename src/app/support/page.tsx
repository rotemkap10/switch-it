import type { Metadata } from "next";
import Link from "next/link";

import {
  LegalPage,
  LegalSection,
  SupportEmailLink,
} from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "תמיכה",
};

export default function SupportPage() {
  return (
    <LegalPage
      title="תמיכה"
      testId="support-page"
      intro={
        <p>
          לכל שאלה, תקלה או בקשה כתבו לנו: <SupportEmailLink />. נשתדל לענות
          תוך כמה ימי עבודה. כדאי לכתוב מכתובת האימייל של החשבון, כדי שנוכל
          למצוא אותו.
        </p>
      }
    >
      <LegalSection title="מספר הרכב כבר רשום בחשבון אחר">
        <p>
          שלחו לנו צילום של רישיון הרכב. אפשר להסתיר בצילום את מספר תעודת
          הזהות. אחרי שנבדוק, נשחרר את המספר בשבילכם. אם אתם חולקים רכב עם
          בן או בת זוג, כתבו לנו ונאפשר לשני החשבונות להשתמש בו.
        </p>
      </LegalSection>

      <LegalSection title="הרכב לא נמצא במאגר משרד התחבורה">
        <p>
          בדקו שהמספר נכון. רכבים חדשים מאוד ואופנועים לפעמים לא מופיעים
          במאגר. שלחו לנו צילום של רישיון הרכב ונאמת אותו ידנית.
        </p>
      </LegalSection>

      <LegalSection title="בעיה במסירה או בהתנהגות של נהג">
        <p>
          ספרו לנו מתי זה קרה ומה הכתובת, ואם אפשר צרפו צילום מסך. נבדוק,
          ובמקרה הצורך נחסום את החשבון. במקרה חירום התקשרו למשטרה ב-100.
        </p>
      </LegalSection>

      <LegalSection title="מחיקת החשבון">
        <p>
          אפשר למחוק את החשבון בעצמכם: במסך הפרופיל, בתחתית העמוד, בחרו
          ״מחיקת החשבון״. אם יש לכם חניה פתוחה או מסירה פעילה, בטלו אותה
          קודם. אם משהו לא עובד, כתבו לנו מכתובת האימייל של החשבון ונמחק אותו
          תוך 30 יום. פרטים נוספים ב
          <Link
            href="/privacy"
            className="font-medium text-accent-hover underline-offset-2 hover:underline"
          >
            מדיניות הפרטיות
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="תקלה באפליקציה">
        <p>
          תארו מה ניסיתם לעשות ומה קרה, ובאיזה מכשיר ודפדפן. צילום מסך עוזר
          מאוד.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
