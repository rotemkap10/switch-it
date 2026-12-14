import { z } from "zod";

export const plateSuffixSchema = z
  .string()
  .trim()
  .regex(/^\d{2}$/, "הזינו את 2 הספרות האחרונות.");

export type PlateSuffixInput = z.infer<typeof plateSuffixSchema>;
