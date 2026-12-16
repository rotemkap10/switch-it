"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { HandoffPushPreprompt } from "@/components/push/HandoffPushPreprompt";
import { NotificationsOffBanner } from "@/components/push/NotificationsOffBanner";
import { notifySeekerHandoffTerminal } from "@/lib/handoff/seeker-handoff-terminal";
import { logPush } from "@/lib/push/log-push";
import { parseHandoffPushPayload } from "@/lib/push/payload";
import { registerHandoffPushPrepromptHandler } from "@/lib/push/preprompt-bus";
import {
  hasShownHandoffPushPreprompt,
  markHandoffPushPrepromptShown,
} from "@/lib/push/preprompt-storage";
import { reconcileHandoffFromPush } from "@/lib/push/reconcile";
import {
  enableWebPush,
  getWebPushPermission,
  getWebPushSupport,
  syncWebPushSubscription,
  type WebPushPermission,
} from "@/lib/push/web-push-client";
import {
  isRealtimeFeedbackSuppressed,
  realtimeFeedbackKey,
  suppressRealtimeFeedback,
} from "@/lib/realtime/feedback-suppression";

type WebPushControllerProps = {
  userId: string;
  hasActiveHandoff: boolean;
};

/** Message the service worker posts on push and on notification tap. */
type ServiceWorkerPushMessage = {
  source: "switch-it-push";
  kind: "received" | "clicked";
  data: unknown;
};

function isPushMessage(value: unknown): value is ServiceWorkerPushMessage {
  return (
    !!value &&
    typeof value === "object" &&
    (value as { source?: unknown }).source === "switch-it-push"
  );
}

/**
 * Web Push in the browser and installed PWA: the same preprompt as native,
 * subscription sync, and the service worker's push/tap messages.
 */
export function WebPushController({
  userId,
  hasActiveHandoff,
}: WebPushControllerProps) {
  const router = useRouter();
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<WebPushPermission | null>(null);
  const [showPreprompt, setShowPreprompt] = useState(false);
  const permissionRef = useRef<WebPushPermission | null>(null);
  const prepromptWaiterRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    permissionRef.current = permission;
  }, [permission]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (getWebPushSupport() !== "supported") {
        return;
      }
      const current = getWebPushPermission();
      if (cancelled) {
        return;
      }
      setSupported(true);
      setPermission(current);
      if (current === "granted") {
        await syncWebPushSubscription().catch(() => false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const finishPreprompt = useCallback(() => {
    prepromptWaiterRef.current?.();
    prepromptWaiterRef.current = null;
  }, []);

  const openPreprompt = useCallback((): Promise<void> => {
    if (permissionRef.current !== "prompt" || hasShownHandoffPushPreprompt()) {
      return Promise.resolve();
    }
    logPush("web permission preprompt shown");
    setShowPreprompt(true);
    return new Promise((resolve) => {
      prepromptWaiterRef.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (!supported) {
      return;
    }
    registerHandoffPushPrepromptHandler(() => openPreprompt());
    return () => {
      registerHandoffPushPrepromptHandler(null);
    };
  }, [openPreprompt, supported]);

  useEffect(() => {
    if (!supported || !("serviceWorker" in navigator)) {
      return;
    }
    const onMessage = (event: MessageEvent) => {
      if (!isPushMessage(event.data)) {
        return;
      }
      const parsed = parseHandoffPushPayload(event.data.data);
      if (event.data.kind === "clicked") {
        if (!parsed) {
          router.refresh();
          return;
        }
        void reconcileHandoffFromPush(parsed, (path) => {
          router.push(path);
          router.refresh();
        });
        return;
      }
      if (parsed?.type === "spot_cancelled" && parsed.recipientRole === "seeker") {
        const key = realtimeFeedbackKey("claim", parsed.claimId, "cancelled");
        if (!isRealtimeFeedbackSuppressed(key)) {
          suppressRealtimeFeedback(key);
          notifySeekerHandoffTerminal({
            claimId: parsed.claimId,
            reason: "publisher_cancel",
          });
        }
      }
      router.refresh();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
    };
  }, [router, supported]);

  useEffect(() => {
    if (!hasActiveHandoff || permission !== "prompt") {
      return;
    }
    const id = window.setTimeout(() => {
      void openPreprompt();
    }, 0);
    return () => window.clearTimeout(id);
  }, [hasActiveHandoff, openPreprompt, permission]);

  async function onEnable() {
    markHandoffPushPrepromptShown();
    setShowPreprompt(false);
    // Asks the browser while still inside the tap, then lets the claim or
    // publish that offered the preprompt carry on.
    const pending = enableWebPush();
    finishPreprompt();
    const result = await pending;
    logPush("web permission result", { result: result.permission });
    setPermission(result.permission);
  }

  function onNotNow() {
    markHandoffPushPrepromptShown();
    setShowPreprompt(false);
    finishPreprompt();
  }

  if (!supported) {
    return null;
  }

  return (
    <>
      {showPreprompt ? (
        <HandoffPushPreprompt onEnable={() => void onEnable()} onNotNow={onNotNow} />
      ) : null}
      {hasActiveHandoff && permission === "denied" ? <NotificationsOffBanner /> : null}
    </>
  );
}
