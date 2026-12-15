"use client";

import { useActionState, useRef, useState } from "react";

import { deleteAccount, type DeleteAccountState } from "@/actions/account";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";

const initialState: DeleteAccountState = {};

/** Bottom of the profile page. Two steps, so one tap never deletes. */
export function DeleteAccountSection() {
  const [confirming, setConfirming] = useState(false);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const [state, dispatch, pending] = useActionState(deleteAccount, initialState);

  function cancel() {
    setConfirming(false);
    queueMicrotask(() => openButtonRef.current?.focus());
  }

  if (!confirming) {
    return (
      <div className="flex flex-col gap-3" data-testid="delete-account-section">
        <Button
          ref={openButtonRef}
          type="button"
          variant="dangerOutline"
          onClick={() => setConfirming(true)}
          data-testid="delete-account-open"
        >
          מחיקת החשבון
        </Button>
      </div>
    );
  }

  return (
    <form
      action={dispatch}
      className="flex flex-col gap-3"
      data-testid="delete-account-confirm"
    >
      <Alert tone="warning" title="למחוק את החשבון?">
        <ul className="list-disc ps-4">
          <li>האימייל, הסיסמה, השם ופרטי הרכב יימחקו, והקרדיטים יאבדו.</li>
          <li>
            מסירות שעשיתם עם נהגים אחרים יישארו אצלם בהיסטוריה, בלי שם ובלי
            פרטי רכב.
          </li>
          <li>
            מספר הרכב יישמר 30 יום, ובזמן הזה אי אפשר לאמת אותו בחשבון חדש בלי
            לפנות אלינו.
          </li>
          <li>אי אפשר לבטל את המחיקה.</li>
        </ul>
      </Alert>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <div className="flex flex-col gap-2">
        <Button
          type="submit"
          variant="dangerOutline"
          loading={pending}
          disabled={pending}
          data-testid="delete-account-submit"
        >
          {pending ? "מוחקים…" : "כן, למחוק את החשבון"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={cancel}
          disabled={pending}
        >
          ביטול
        </Button>
      </div>
    </form>
  );
}
