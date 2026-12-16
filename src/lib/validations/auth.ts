import { z } from "zod";

import { PASSWORD_MISMATCH_MESSAGE } from "@/lib/auth/password-recovery";
import { describePasswordPolicyFailure } from "@/lib/auth/password-policy";

export const registerSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "צריך להזין שם תצוגה.")
    .max(50, "שם התצוגה יכול לכלול עד 50 תווים."),
  email: z.email("הזינו כתובת אימייל תקינה."),
  password: z.string().superRefine((value, ctx) => {
    const failure = describePasswordPolicyFailure(value);
    if (failure) {
      ctx.addIssue({
        code: "custom",
        message: failure,
      });
    }
  }),
});

/** Login only requires a non-empty password — do not apply signup policy. */
export const loginSchema = z.object({
  email: z.email("הזינו כתובת אימייל תקינה."),
  password: z.string().min(1, "צריך להזין סיסמה."),
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.email("הזינו כתובת אימייל תקינה."),
});

export const resetPasswordSchema = z
  .object({
    password: z.string().superRefine((value, ctx) => {
      const failure = describePasswordPolicyFailure(value);
      if (failure) {
        ctx.addIssue({
          code: "custom",
          message: failure,
        });
      }
    }),
    confirm_password: z.string().min(1, "הזינו שוב את הסיסמה החדשה."),
  })
  .superRefine((value, ctx) => {
    if (value.password !== value.confirm_password) {
      ctx.addIssue({
        code: "custom",
        path: ["confirm_password"],
        message: PASSWORD_MISMATCH_MESSAGE,
      });
    }
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
