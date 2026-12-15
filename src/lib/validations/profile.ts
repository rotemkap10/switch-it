import { z } from "zod";

export const updateDisplayNameSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "שם התצוגה צריך לכלול לפחות 2 תווים.")
    .max(50, "שם התצוגה יכול לכלול עד 50 תווים."),
});

export type UpdateDisplayNameInput = z.infer<typeof updateDisplayNameSchema>;
