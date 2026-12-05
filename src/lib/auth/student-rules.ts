import { z } from "zod";
import { clean, nameKey, parseDate } from "@/modules/imports/cells";

/**
 * Student sign-in input rules and limits (docs/SPEC.md > Student accounts, Sign-in security).
 * Pure: shared by the server actions and their tests.
 */

/** "12-34567" or " 1234567 " -> "1234567". */
const studentId = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\d{7}$/, { error: "Enter your 7-digit Student ID." }));

export const signInSchema = z.object({
  student_id: studentId,
  password: z.string().min(1, { error: "Enter your password." }).max(200),
});

/** Month / day / year dropdowns -> an ISO date that exists. */
export const birthdateSchema = z
  .object({ month: z.string(), day: z.string(), year: z.string() })
  .transform((v, ctx) => {
    if (!v.month || !v.day || !v.year) {
      ctx.addIssue({ code: "custom", message: "Choose your birth month, day and year.", path: ["birthdate"] });
      return z.NEVER;
    }
    const iso = parseDate(`${v.year}-${v.month}-${v.day}`);
    if (!iso) {
      ctx.addIssue({ code: "custom", message: "That date doesn't exist.", path: ["birthdate"] });
      return z.NEVER;
    }
    return iso;
  });

export const identitySchema = z.object({ student_id: studentId });

export const lastNameSchema = z
  .string()
  .transform(clean)
  .pipe(z.string().min(1, { error: "Enter your last name." }).max(80));

/** Last-name mode (the SAO's setting when MIS can't share birthdates): case and spacing don't matter. */
export const sameLastName = (typed: string, stored: string) => nameKey(typed) === nameKey(stored);

/** 8+ characters, some letters, not the Student ID. Checked again on the server. */
export function newPasswordSchema(studentIdValue: string) {
  return z
    .object({
      password: z
        .string()
        .min(8, { error: "Use at least 8 characters." })
        .max(128, { error: "Use at most 128 characters." })
        .regex(/\p{L}/u, { error: "Include some letters, not only numbers." })
        .refine((v) => !v.replace(/[\s-]/g, "").includes(studentIdValue), {
          error: "Don't use your Student ID in your password.",
        }),
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { error: "The passwords don't match.", path: ["confirm"] });
}

export const STUDENT_LIMITS = {
  /** Wrong tries per Student ID + device (IP) before a 15-minute lock. */
  device: 5,
  /** Wrong tries per IP: computer labs share one, so this is high. Lower without Turnstile. */
  ipWithCaptcha: 300,
  ipWithoutCaptcha: 100,
  /** Turnstile is asked for after this many wrong tries on a device... */
  captchaAfterDevice: 3,
  /** ...or this many from one IP. */
  captchaAfterIp: 20,
} as const;

export const studentKeys = {
  device: (studentIdValue: string, ip: string) => `student:${studentIdValue}:${ip}`,
  ip: (ip: string) => `student-ip:${ip}`,
};

export const ipLimit = (captchaOn: boolean) =>
  captchaOn ? STUDENT_LIMITS.ipWithCaptcha : STUDENT_LIMITS.ipWithoutCaptcha;

/** Whether this try must pass Turnstile first (only when Turnstile is configured). */
export const needsCaptcha = (captchaOn: boolean, deviceFailures: number, ipFailures: number) =>
  captchaOn && (deviceFailures >= STUDENT_LIMITS.captchaAfterDevice || ipFailures >= STUDENT_LIMITS.captchaAfterIp);

/** ?s=BSIT 3A Day from the class mayor's link: shown, never trusted. */
export function sectionHint(v: unknown): string | null {
  const s = clean(String(v ?? "")).slice(0, 40);
  return /^[A-Za-z][A-Za-z0-9-]* \d[A-Za-z0-9]{1,4}( (Day|Night))?$/.test(s) ? s : null;
}

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
