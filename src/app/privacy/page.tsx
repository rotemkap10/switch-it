import type { Metadata } from "next";

import {
  LegalPage,
  LegalSection,
  SupportEmailLink,
} from "@/components/legal/LegalPage";
import { LEGAL_UPDATED_AT } from "@/lib/legal";

export const metadata: Metadata = {
  title: "מדיניות פרטיות",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="מדיניות פרטיות"
      updatedAt={LEGAL_UPDATED_AT}
      testId="privacy-page"
      intro={
        <p>
          Switch It מחברת בין נהגים שעומדים לפנות חניה ברחוב לבין נהגים שמחפשים
          חניה. השירות מופעל על ידי Rotem Kaplan, והוא נמצא כרגע בשלב פיילוט.
          כאן מוסבר איזה מידע אנחנו אוספים, למה, עם מי הוא משותף ואיך אפשר
          לעיין בו או למחוק אותו.
        </p>
      }
    >
      <LegalSection title="איזה מידע אנחנו אוספים">
        <ul className="help-list">
          <li>
            <strong className="font-medium text-foreground">חשבון:</strong>{" "}
            כתובת אימייל, שם תצוגה וסיסמה. הסיסמה נשמרת מוצפנת אצל ספק
            ההזדהות, ואין לנו גישה אליה.
          </li>
          <li>
            <strong className="font-medium text-foreground">רכב:</strong> מספר
            רכב, יצרן, דגם, שנה וצבע. את 4 התווים האחרונים של מספר השלדה אנחנו
            משווים למאגר משרד התחבורה ולא שומרים.
          </li>
          <li>
            <strong className="font-medium text-foreground">
              מיקום החניה שאתם משתפים:
            </strong>{" "}
            הנקודה במפה, כתובת משוערת וזמן היציאה.
          </li>
          <li>
            <strong className="font-medium text-foreground">
              המיקום שלכם כשאתם תופסים חניה:
            </strong>{" "}
            משמש רק לבדיקה שאתם במרחק של עד 1.5 ק״מ מהחניה, ולא נשמר.
          </li>
          <li>
            <strong className="font-medium text-foreground">
              מיקום חי במהלך מסירה:
            </strong>{" "}
            מי שתפס חניה משתף את המיקום שלו עם מי שמפנה אותה, מרגע שהמסירה
            מתחילה ועד שהיא מסתיימת. אנחנו שומרים רק את המיקום האחרון, והוא
            נמחק כשהמסירה מסתיימת. באפליקציה לטלפון השיתוף יכול להמשיך ברקע,
            רק בזמן מסירה פעילה. המיקום משמש גם לבדיקה שמי שתפס את החניה הגיע
            אליה לפני שהמסירה מאושרת.
          </li>
          <li>
            <strong className="font-medium text-foreground">פעילות:</strong>{" "}
            חניות שפרסמתם, מסירות, ביטולים וסיבותיהם ויתרת הקרדיטים.
          </li>
          <li>
            <strong className="font-medium text-foreground">מידע טכני:</strong>{" "}
            פתיחות של האפליקציה, פעולות שנכשלו ושגיאות, יחד עם סוג המכשיר וגרסת
            האפליקציה. לפני השליחה אנחנו מסירים מהם קואורדינטות, מספרי רכב,
            כתובות אימייל ומפתחות גישה. בנוסף אנחנו רושמים כל ניסיון לאמת רכב
            (הצליח או לא), בלי מספר הרכב ובלי מספר השלדה.
          </li>
          <li>
            <strong className="font-medium text-foreground">התראות:</strong> אם
            תאפשרו התראות באפליקציה לטלפון, נשמור את מזהה ההתראות של המכשיר.
          </li>
          <li>
            <strong className="font-medium text-foreground">במכשיר שלכם:</strong>{" "}
            עוגיות התחברות והעדפות כמו צלילים ורטט. אין לנו עוגיות פרסום או
            מעקב.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="למה אנחנו משתמשים במידע">
        <ul className="help-list">
          <li>כדי להפעיל את השירות: להציג חניות, לתאם מסירות ולנהל קרדיטים.</li>
          <li>כדי שהנהג השני יזהה אתכם בזמן המסירה.</li>
          <li>
            כדי למנוע הונאות: אימות הרכב מול משרד התחבורה, חשבון מאומת אחד
            לכל רכב, בדיקה שמי שתפס את החניה נמצא לידה, והגבלה של מסירה אחת
            בשבוע בין אותם שני חשבונות.
          </li>
          <li>כדי לתקן תקלות, לשפר את השירות ולענות לפניות.</li>
        </ul>
        <p>
          אנחנו לא מוכרים מידע, לא משתמשים בו לפרסום ולא בונים עליכם פרופיל
          שיווקי.
        </p>
      </LegalSection>

      <LegalSection title="מה רואים משתמשים אחרים">
        <ul className="help-list">
          <li>
            כל המשתמשים המחוברים רואים חניות זמינות: מיקום, כתובת משוערת וזמן
            יציאה. השם שלכם לא מוצג.
          </li>
          <li>
            בזמן מסירה, הצד השני רואה את היצרן, הדגם, השנה והצבע של הרכב שלכם,
            ואת מספר הרכב בלי שתי הספרות האחרונות.
          </li>
          <li>
            מי שמפנה את החניה רואה את המיקום החי של מי שתפס אותה, עד שהמסירה
            מסתיימת.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="שירותים חיצוניים">
        <p>
          אנחנו נעזרים בספקים כדי להפעיל את השירות. חלקם עשויים לשמור מידע
          מחוץ לישראל.
        </p>
        <ul className="help-list">
          <li>
            <strong className="font-medium text-foreground">Supabase:</strong>{" "}
            מסד הנתונים וההזדהות.
          </li>
          <li>
            <strong className="font-medium text-foreground">Resend:</strong>{" "}
            שליחת המיילים של החשבון, כמו אישור אימייל ואיפוס סיסמה. נשלחים
            אליהם כתובת האימייל ותוכן המייל.
          </li>
          <li>
            <strong className="font-medium text-foreground">Vercel:</strong>{" "}
            אחסון האתר.
          </li>
          <li>
            <strong className="font-medium text-foreground">MapTiler:</strong>{" "}
            המפות וחיפוש הכתובות. כדי להציג מפה ולמצוא כתובת נשלחים אליהם
            האזור שבמפה או הקואורדינטות של החניה.
          </li>
          <li>
            <strong className="font-medium text-foreground">
              משרד התחבורה (data.gov.il):
            </strong>{" "}
            בדיקת מספר הרכב במאגר הרכב הציבורי. נשלח רק מספר הרכב.
          </li>
          <li>
            <strong className="font-medium text-foreground">CarImages:</strong>{" "}
            תמונת הרכב לפי יצרן, דגם, שנה וצבע. מספר הרכב לא נשלח.
          </li>
          <li>
            <strong className="font-medium text-foreground">
              Waze, Google Maps ו-Apple Maps:
            </strong>{" "}
            רק כשאתם בוחרים לנווט, האפליקציה שבחרתם נפתחת עם מיקום החניה.
          </li>
          <li>
            <strong className="font-medium text-foreground">Apple ו-Google:</strong>{" "}
            שליחת התראות לאפליקציה בטלפון, אם אפשרתם אותן.
          </li>
          <li>
            <strong className="font-medium text-foreground">
              שירות ההתראות של הדפדפן:
            </strong>{" "}
            אם אפשרתם התראות באתר, הן עוברות דרך שירות ההתראות של הדפדפן שלכם
            (למשל Google ב-Chrome, Apple ב-Safari או Mozilla ב-Firefox). תוכן
            ההתראה מוצפן בדרך.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="כמה זמן אנחנו שומרים מידע">
        <ul className="help-list">
          <li>פרטי החשבון והרכב: כל עוד החשבון פעיל.</li>
          <li>מספר הרכב של חשבון שנמחק: 30 יום אחרי המחיקה.</li>
          <li>מיקום חי: עד סוף המסירה.</li>
          <li>מידע טכני וניסיונות אימות רכב: 30 יום.</li>
          <li>
            היסטוריית חניות, מסירות וקרדיטים: כל עוד החשבון פעיל, כדי להציג
            לכם היסטוריה ויתרה.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="הזכויות שלכם">
        <p>
          אפשר לעיין בפרטים ולתקן אותם במסך הפרופיל. כדי לקבל עותק של המידע
          שלכם, כתבו לנו מכתובת האימייל של החשבון: <SupportEmailLink />. נטפל
          בבקשה תוך 30 יום.
        </p>
        <p>
          את החשבון אפשר למחוק בעצמכם, בתחתית מסך הפרופיל. המחיקה מיידית ואי
          אפשר לבטל אותה. נמחקים האימייל, הסיסמה, השם, פרטי הרכב, מכשירי
          ההתראות והמידע הטכני. רישומי מסירות עם משתמשים אחרים נשמרים בלי שם
          ובלי פרטי רכב, וכתובות החניות שפרסמתם נמחקות מהם, כדי שההיסטוריה
          והקרדיטים של המשתמשים האחרים יישארו נכונים. כדי למנוע ניצול לרעה,
          מספר הרכב נשמר עוד 30 יום, ובזמן הזה אי אפשר לאמת אותו בחשבון חדש
          בלי לפנות אלינו.
        </p>
        <p>
          אם לדעתכם לא טיפלנו במידע כמו שצריך, אפשר גם לפנות לרשות להגנת
          הפרטיות.
        </p>
      </LegalSection>

      <LegalSection title="אבטחה">
        <p>
          המידע עובר בחיבור מוצפן, והגישה אליו מוגבלת לפי הרשאות. כל משתמש
          יכול לקרוא רק את המידע שלו, ומה שמוצג לצד השני במסירה. אין מערכת
          מאובטחת לחלוטין, ואם נגלה דליפה שנוגעת לכם נודיע לכם.
        </p>
      </LegalSection>

      <LegalSection title="מי יכול להשתמש">
        <p>
          השירות מיועד לנהגים עם רישיון נהיגה בתוקף. אנחנו לא אוספים ביודעין
          מידע על מי שאין לו רישיון נהיגה.
        </p>
      </LegalSection>

      <LegalSection title="שינויים במדיניות">
        <p>
          כשנשנה את המדיניות, נעדכן את התאריך בראש העמוד. על שינוי מהותי
          נודיע באפליקציה או במייל.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
