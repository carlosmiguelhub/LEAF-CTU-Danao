import { z } from "zod";
import { parseDate } from "@/modules/imports/cells";
import type { Term } from "./label";

/**
 * The create / edit period drawer (docs/SPEC.md > Sessions). Dates are calendar days in Asia/Manila:
 * a period starts at 00:00 of its start day and closes at 23:59:59 of its end day.
 */

export const TERMS: { value: Term; label: string }[] = [
  { value: "1st", label: "First Semester" },
  { value: "2nd", label: "Second Semester" },
  { value: "summer", label: "Summer" },
];

/** A calendar day typed in the drawer, or null when left blank. */
const day = z.string().transform((v, ctx) => {
  if (!v.trim()) return null;
  const d = parseDate(v);
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Enter a real date." });
    return z.NEVER;
  }
  return d;
});

const colleges = z
  .array(z.coerce.number().int().positive())
  .min(1, { error: "Choose at least one college." })
  .transform((ids) => [...new Set(ids)]);

const datesInOrder = <T extends { opens: string | null; closes: string | null }>(v: T) =>
  !v.opens || !v.closes || v.closes >= v.opens;
const orderError = { error: "The end date can't be before the start date.", path: ["closes"] };

export const editPeriodForm = z.object({ colleges, opens: day, closes: day }).refine(datesInOrder, orderError);

export const newPeriodForm = z
  .object({
    term: z.enum(["1st", "2nd", "summer"], { error: "Choose the semester." }),
    academic_year: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{4}$/, { error: "Use a school year like 2026-2027.", abort: true })
      .refine((v) => Number(v.slice(5)) === Number(v.slice(0, 4)) + 1, {
        error: "The two years must follow each other, like 2026-2027.",
      }),
    colleges,
    opens: day,
    closes: day,
  })
  .refine(datesInOrder, orderError);

/** FormData -> the shape the schemas read (colleges are checkboxes, so there can be many). */
export const periodValues = (form: FormData) => ({
  term: String(form.get("term") ?? ""),
  academic_year: String(form.get("academic_year") ?? ""),
  colleges: form.getAll("colleges").map(String),
  opens: String(form.get("opens") ?? ""),
  closes: String(form.get("closes") ?? ""),
});

/** 00:00 of a Manila calendar day, as an ISO timestamp. */
export const manilaDayStart = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00+08:00`).toISOString() : null);

/** The last second of a Manila calendar day, as an ISO timestamp. */
export const manilaDayEnd = (iso: string | null) => (iso ? new Date(`${iso}T23:59:59+08:00`).toISOString() : null);

/** The Manila calendar day of a timestamp ("2026-12-05"), for date inputs. Empty for none. */
export function manilaDay(ts: string | null): string {
  if (!ts) return "";
  return new Date(new Date(ts).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

/** The school year a date falls in: from June on it is that year's, before June the previous one's. */
export function schoolYearOf(d: Date): string {
  const manila = new Date(d.getTime() + 8 * 3600_000);
  const y = manila.getUTCFullYear();
  const start = manila.getUTCMonth() >= 5 ? y : y - 1;
  return `${start}-${start + 1}`;
}
