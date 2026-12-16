import { REDACTED_LOG_KEYS } from "@/lib/location/redacted-log-keys";

/**
 * Publisher-side live location receive diagnostics.
 * Flat single-line strings for Capacitor Logcat (no [object Object]).
 */
export function logHandoffLiveReceiver(
  stage: string,
  fields: Record<string, unknown> = {},
): void {
  const parts = Object.entries(fields)
    .filter(([key, value]) => !REDACTED_LOG_KEYS.has(key) && value != null && value !== "")
    .map(([key, value]) => `${key}=${String(value)}`);
  const message = parts.length
    ? `[switch-it:handoff-live-receiver] ${stage} ${parts.join(" ")}`
    : `[switch-it:handoff-live-receiver] ${stage}`;
  console.info(message);
}
