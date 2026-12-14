/** Fields that must never reach a console or log drain. */
export const REDACTED_LOG_KEYS = new Set([
  "token",
  "accessToken",
  "authorization",
  "jwt",
  "apikey",
  "publishableKey",
  "lat",
  "lng",
  "latitude",
  "longitude",
]);
