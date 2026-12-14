import { REDACTED_LOG_KEYS } from "@/lib/location/redacted-log-keys";

/**
 * Live-handoff pipeline diagnostics.
 * Always-on so production Capacitor + Safari two-device tests can be grepped
 * with the stable `[switch-it:handoff-live]` prefix. Never logs auth tokens
 * or coordinates.
 */
export function logHandoffLive(
  stage: string,
  fields: Record<string, unknown> = {},
): void {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (REDACTED_LOG_KEYS.has(key)) {
      continue;
    }
    safe[key] = value;
  }
  const message = `[switch-it:handoff-live] ${stage}`;
  if (Object.keys(safe).length === 0) {
    console.info(message);
    return;
  }
  console.info(message, safe);
}
