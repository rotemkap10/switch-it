import type { ReactNode } from "react";

import { LegalLinks } from "@/components/legal/LegalLinks";
import { SupportEmailLink } from "@/components/legal/LegalPage";
import { Card } from "@/components/ui/Card";

const FLOW_STEPS = ["שיתוף", "תפיסה", "ניווט", "מפגש", "אישור"] as const;

function HelpSection({
  title,
  children,
  testId,
}: {
  title: string;
  children: ReactNode;
  testId: string;
}) {
  return (
    <Card className="help-card min-w-0" data-testid={testId}>
      <h2 className="text-base font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <div className="mt-2 flex flex-col gap-2 text-sm leading-6 text-muted">
        {children}
      </div>
    </Card>
  );
}

export function HelpSafetyContent() {
  return (
    <div className="help-page" data-testid="help-safety-page">
      <HelpSection title="איך Switch It עובדת" testId="help-section-how">
        <ol className="help-flow" aria-label="שלבי המסירה">
          {FLOW_STEPS.map((step, index) => (
            <li key={step} className="help-flow__item">
              {index > 0 ? (
                <span className="help-flow__arrow" aria-hidden="true">
                  ←
                </span>
              ) : null}
              <span className="help-flow__step">{step}</span>
            </li>
          ))}
        </ol>
        <p>
          מי שעומד לפנות חניה ברחוב משתף מתי הוא מתכנן לצאת. נהג אחר יכול
          לתפוס את המסירה וללחוץ על{" "}
          <strong className="font-medium text-foreground">ניווט לחניה</strong>{" "}
          כדי להגיע. כל לחיצה פותחת את Waze, Google Maps או Apple Maps.
        </p>
      </HelpSection>

      <HelpSection title="זמנים" testId="help-section-timing">
        <ul className="help-list">
          <li>
            מי שמפנה את החניה בוחר זמן יציאה: <strong className="font-medium text-foreground">עכשיו עד 10 דקות</strong>
          </li>
          <li>המסירה מתחילה אוטומטית בזמן היציאה שנבחר</li>
          <li>
            <strong className="font-medium text-foreground">יוצאים עכשיו</strong>{" "}
            מקדים את ההתחלה. אם עדיין אף אחד לא תפס את החניה, היא נשארת
            זמינה לתפיסה במשך 3 הדקות האלה.
          </li>
          <li>
            מסירה פעילה = <strong className="font-medium text-foreground">3 דקות</strong>
          </li>
          <li>
            מי שמפנה את החניה יכול ללחוץ על{" "}
            <strong className="font-medium text-foreground">להמתין עוד 2 דק׳</strong>{" "}
            פעם אחת, עד 5 דקות לכל היותר מתחילת המסירה בפועל
          </li>
        </ul>
      </HelpSection>

      <HelpSection title="השלמת המסירה" testId="help-section-complete">
        <p>
          מי שמפנה את החניה מזהה את הרכב שהגיע. מספרי הרכב מוצגים חלקית.
          מזינים את{" "}
          <strong className="font-medium text-foreground">2 הספרות האחרונות</strong>{" "}
          של הרכב שהגיע ולוחצים על{" "}
          <strong className="font-medium text-foreground">אישור המסירה</strong>.
          הקרדיטים עוברים רק אחרי שהאישור מצליח.
        </p>
        <p>
          תמונות הרכבים נלקחות מקטלוג לפי יצרן, דגם ושנה. כשאין התאמה מוצג
          איור כללי.
        </p>
      </HelpSection>

      <HelpSection title="קרדיטים וביטולים" testId="help-section-credits">
        <ul className="help-list">
          <li>תפיסת חניה לא עולה קרדיט</li>
          <li>
            מסירה שהושלמה: מי שמחפש חניה{" "}
            <strong className="font-medium text-foreground"><span dir="ltr">−1</span></strong>, מי שמפנה{" "}
            <strong className="font-medium text-foreground"><span dir="ltr">+1</span></strong>
          </li>
          <li>
            ביטול, <strong className="font-medium text-foreground">ויתור על החניה</strong> או
            זמן שנגמר = לא עוברים קרדיטים
          </li>
        </ul>
      </HelpSection>

      <HelpSection title="בטיחות וחניה ציבורית" testId="help-section-safety">
        <p>
          Switch It מתאמת בין שני נהגים. היא לא שומרת, לא מחזיקה ולא מבטיחה
          חניה ציבורית, ומישהו אחר עלול לתפוס אותה קודם.
        </p>
        <p>
          השתמשו באפליקציה ובניווט רק כשזה בטוח וחוקי. לפני שמשלימים את
          המסירה, ודאו שזה באמת הרכב והמקום הנכונים.
        </p>
      </HelpSection>

      <HelpSection title="משהו לא עובד?" testId="help-section-tips">
        <ul className="help-list">
          <li>בדקו את הרשאת המיקום</li>
          <li>בדקו את החיבור לאינטרנט</li>
          <li>פתחו מחדש את האפליקציה אם המידע נראה לא מעודכן</li>
          <li>ודאו שהסיכה במפה נמצאת במקום הנכון</li>
        </ul>
      </HelpSection>
      <HelpSection title="תמיכה ופרטיות" testId="help-section-support">
        <p>
          לשאלות, לדיווח על נהג או על תקלה, ולבקשות על המידע שלכם:{" "}
          <SupportEmailLink />
        </p>
        <LegalLinks className="justify-start" />
      </HelpSection>
    </div>
  );
}
