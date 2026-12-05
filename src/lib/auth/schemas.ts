import { z } from "zod";

/** Input rules for the SAO sign-in steps. Server actions parse FormData through these, never trusting the form. */

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter your SAO email address." })),
  password: z.string().min(1, { error: "Enter your password." }).max(200),
});

/** A 6-digit authenticator code; spaces (as in "123 456") are ignored. */
export const totpCode = z
  .string()
  .transform((s) => s.replace(/\s+/g, ""))
  .pipe(z.string().regex(/^\d{6}$/, { error: "Enter the 6-digit code from your authenticator app." }));

export const verifySchema = z.object({ code: totpCode });

export const enrollSchema = z.object({ factorId: z.uuid(), code: totpCode });

export const ADMIN_PASSWORD_MIN = 12;

/** The SAO's own password: 12+ characters (docs/SPEC.md), typed twice. */
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(ADMIN_PASSWORD_MIN, { error: `Use at least ${ADMIN_PASSWORD_MIN} characters.` })
      .max(128, { error: "Use 128 characters or fewer." })
      .refine((p) => p.trim().length >= ADMIN_PASSWORD_MIN, {
        error: `Use at least ${ADMIN_PASSWORD_MIN} characters that aren't spaces.`,
      }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { error: "The two passwords don't match.", path: ["confirm"] });

/** The first error per field, for the form. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
