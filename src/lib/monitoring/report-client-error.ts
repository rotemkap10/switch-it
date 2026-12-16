import { reportAppEvent } from "@/lib/monitoring/report-app-event";
import { isStaleClientBuildError } from "@/lib/navigation/stale-client-build";

/** Browser noise, not app failures. */
const IGNORED_MESSAGE = /ResizeObserver loop|^Script error\.?$/i;

/** Report an uncaught or render error, once per page load. */
export function reportClientError(value: unknown, source: string): void {
  const error = value instanceof Error ? value : null;
  const message =
    error?.message ?? (typeof value === "string" ? value : "Non-error thrown");
  const digest = (value as { digest?: unknown } | null | undefined)?.digest;

  if (
    IGNORED_MESSAGE.test(message) ||
    error?.name === "AbortError" ||
    // redirect() / notFound() control flow.
    (typeof digest === "string" && digest.startsWith("NEXT_"))
  ) {
    return;
  }

  reportAppEvent(
    {
      kind: "client_error",
      name: source,
      code: isStaleClientBuildError(value)
        ? "STALE_BUILD"
        : typeof digest === "string"
          ? digest
          : error?.name,
      message,
      stack: error?.stack,
    },
    { oncePerPageLoad: true },
  );
}
