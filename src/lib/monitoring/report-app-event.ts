import { scrubText } from "@/lib/monitoring/scrub";

/**
 * Sends errors and app opens to our own database (report_app_event RPC).
 *
 * Events are written to localStorage first and removed once delivered, so a
 * failure caused by a dropped connection, a reload, or a missing session is
 * still reported later. Reporting must never throw or block the UI.
 */

export type AppEvent = {
  kind: "app_opened" | "action_failed" | "load_failed" | "client_error";
  name: string;
  code?: string;
  message?: string;
  stack?: string;
  claimId?: string;
};

type QueuedEvent = AppEvent & {
  key: string;
  atMs: number;
  route: string;
  platform: string;
};

export const APP_EVENT_QUEUE_KEY = "switch-it:app-events";
export const APP_EVENT_MAX_AGE_MS = 24 * 60 * 60_000;
const MAX_QUEUED = 30;
/** A page stuck in an error loop stops reporting after this many events. */
const MAX_PER_PAGE_LOAD = 50;

const UUID_RE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

let reportedCount = 0;
const reportedOnce = new Set<string>();
let activeFlush: Promise<void> | null = null;

function readQueue(): QueuedEvent[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(APP_EVENT_QUEUE_KEY) ?? "[]",
    );
    return Array.isArray(parsed)
      ? (parsed as QueuedEvent[]).filter(
          (event) => Date.now() - event.atMs < APP_EVENT_MAX_AGE_MS,
        )
      : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedEvent[]): void {
  try {
    window.localStorage.setItem(
      APP_EVENT_QUEUE_KEY,
      JSON.stringify(queue.slice(-MAX_QUEUED)),
    );
  } catch {
    // Storage unavailable: the event is lost, the app is not.
  }
}

function currentPlatform(): string {
  const { Capacitor } = window as {
    Capacitor?: { getPlatform?: () => string };
  };
  const native = Capacitor?.getPlatform?.();
  if (native && native !== "web") {
    return native;
  }
  return window.matchMedia?.("(display-mode: standalone)").matches
    ? "pwa"
    : "web";
}

async function deliver(): Promise<void> {
  if (readQueue().length === 0 || navigator.onLine === false) {
    return;
  }
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    return;
  }

  for (const event of readQueue()) {
    const { error, status } = await supabase.rpc("report_app_event", {
      p_kind: event.kind,
      p_name: event.name,
      p_occurred_at: new Date(event.atMs).toISOString(),
      p_code: event.code ?? null,
      p_message: event.message ?? null,
      p_stack: event.stack ?? null,
      p_route: event.route,
      p_platform: event.platform,
      p_app_version: process.env.NEXT_PUBLIC_APP_VERSION ?? null,
      p_claim_id: event.claimId ?? null,
    });
    // Unreachable: keep the rest for later. Rejected: drop, it will not improve.
    if (error && (status === 0 || status >= 500)) {
      return;
    }
    writeQueue(readQueue().filter((queued) => queued.key !== event.key));
  }
}

export function flushAppEvents(): Promise<void> {
  activeFlush ??= deliver()
    .catch(() => {})
    .finally(() => {
      activeFlush = null;
    });
  return activeFlush;
}

export function reportAppEvent(
  event: AppEvent,
  options: { oncePerPageLoad?: boolean } = {},
): void {
  if (typeof window === "undefined" || process.env.NODE_ENV === "development") {
    return;
  }
  try {
    if (options.oncePerPageLoad) {
      const fingerprint = [event.kind, event.name, event.code, event.message].join("|");
      if (reportedOnce.has(fingerprint)) {
        return;
      }
      reportedOnce.add(fingerprint);
    }
    if (reportedCount >= MAX_PER_PAGE_LOAD) {
      return;
    }
    reportedCount += 1;

    const atMs = Date.now();
    writeQueue([
      ...readQueue(),
      {
        kind: event.kind,
        name: event.name,
        code: event.code,
        message: scrubText(event.message) || undefined,
        stack: scrubText(event.stack, 2000) || undefined,
        claimId:
          event.claimId && UUID_RE.test(event.claimId)
            ? event.claimId
            : undefined,
        key: `${atMs}-${Math.random().toString(36).slice(2)}`,
        atMs,
        route: window.location.pathname,
        platform: currentPlatform(),
      },
    ]);
    void flushAppEvents();
  } catch {
    // Reporting is best-effort.
  }
}

export function resetAppEventsForTests(): void {
  reportedCount = 0;
  reportedOnce.clear();
  activeFlush = null;
}
