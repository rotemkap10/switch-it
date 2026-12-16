import { z } from "zod";

import { sanitizeLocationLabel } from "@/lib/geocoding/sanitize-location-label";
import {
  LEAVE_DELAY_MAX_MINUTES,
  LEAVE_DELAY_MIN_MINUTES,
} from "@/lib/spots/constants";

/**
 * Client submits delay only. Absolute timestamps are computed in the
 * publish_spot RPC from the database clock.
 */
export const publishSpotSchema = z.object({
  latitude: z.coerce
    .number({ error: "בחרו מיקום במפה." })
    .min(-90, "המיקום לא תקין.")
    .max(90, "המיקום לא תקין."),
  longitude: z.coerce
    .number({ error: "בחרו מיקום במפה." })
    .min(-180, "המיקום לא תקין.")
    .max(180, "המיקום לא תקין."),
  address: z
    .string()
    .max(200, "הכתובת יכולה להכיל עד 200 תווים.")
    .optional()
    .transform((value) => sanitizeLocationLabel(value ?? null)),
  available_in_minutes: z.coerce
    .number({ error: "בחרו מתי יוצאים." })
    .int("בחרו מתי יוצאים.")
    .min(LEAVE_DELAY_MIN_MINUTES, "בחרו מתי יוצאים.")
    .max(LEAVE_DELAY_MAX_MINUTES, "בחרו מתי יוצאים."),
});

export type PublishSpotInput = z.infer<typeof publishSpotSchema>;
