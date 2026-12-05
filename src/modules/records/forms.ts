import { z } from "zod";
import { clean, middleInitial, parseDate, parseSection, suffix } from "@/modules/imports/cells";

/**
 * Hand edits on Records use the same checks as imports (docs/SPEC.md > Records). Server actions parse
 * FormData through these; the drawers show the first error per field.
 */

const name = (label: string) =>
  z
    .string()
    .transform(clean)
    .pipe(
      z
        .string()
        .min(1, { error: `Enter the ${label}.` })
        .max(80, { error: `The ${label} is too long.` }),
    );

const id = z.coerce.number().int().positive();
const optionalText = (max: number) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().max(max))
    .transform((v) => v || null);

export const instructorForm = z.object({
  college_id: id,
  last_name: name("last name"),
  first_name: name("first name"),
  middle_initial: z.string().transform(middleInitial),
  academic_rank: optionalText(60).transform((v) => v?.toUpperCase() ?? null),
});

export const subjectForm = z.object({
  college_id: id,
  course_code: z
    .string()
    .transform((v) => clean(v).toUpperCase())
    .pipe(z.string().min(1, { error: "Enter the course code." }).max(20)),
  title: z
    .string()
    .transform(clean)
    .pipe(z.string().min(1, { error: "Enter the title." }).max(200)),
  units: z
    .string()
    .transform(clean)
    .pipe(
      z.union([
        z.literal(""),
        z.string().regex(/^\d{1,2}(\.\d)?$/, { error: "Units must be a number like 3 or 1.5." }),
      ]),
    )
    .transform((v) => (v ? Number(v) : null)),
});

/** New-birthdate field: empty keeps the stored one; the date is hashed by the action, never stored. */
const birthdate = z.string().transform((v, ctx) => {
  if (!clean(v)) return null;
  const d = parseDate(v);
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Enter a real date." });
    return z.NEVER;
  }
  return d;
});

export const studentForm = z.object({
  last_name: name("last name"),
  first_name: name("first name"),
  middle_initial: z.string().transform(middleInitial),
  suffix: z
    .string()
    .transform(suffix)
    .refine((v) => v === null || v.length <= 5, { error: "Use JR, SR, III…" }),
  college_id: id,
  birthdate,
});

export const newStudentForm = studentForm.extend({
  student_id: z
    .string()
    .transform(clean)
    .pipe(z.string().regex(/^\d{7}$/, { error: "Student ID must be 7 digits." })),
});

export const programForm = z.object({
  college_id: id,
  code: z
    .string()
    .transform((v) => clean(v).toUpperCase())
    .pipe(
      z
        .string()
        .regex(/^[A-Z][A-Z0-9]*(-[A-Z][A-Z0-9]*)*$/, { error: "Use a code like BSIT or BIT-ELX." })
        .max(20),
    ),
  name: z
    .string()
    .transform(clean)
    .pipe(z.string().min(1, { error: "Enter the program name." }).max(200)),
});

export const collegeForm = z.object({
  code: z
    .string()
    .transform((v) => clean(v).toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{2,10}$/, { error: "Use 2-10 letters, like COT." })),
  name: z
    .string()
    .transform(clean)
    .pipe(z.string().min(1, { error: "Enter the college name." }).max(200)),
});

export const classForm = z.object({
  semester_id: id,
  section: z.string().transform((v, ctx) => {
    const s = parseSection(v);
    if (!s) {
      ctx.addIssue({ code: "custom", message: "Use a section like BSIT 3A or BSIT 3A Night." });
      return z.NEVER;
    }
    return s;
  }),
  subject_id: id,
  instructor_id: id,
});

export const voidForm = z.object({
  response_id: z.uuid(),
  reason: z
    .string()
    .transform(clean)
    .pipe(
      z
        .string()
        .min(5, { error: "Say why this form is voided (at least 5 characters)." })
        .max(500, { error: "Keep the reason under 500 characters." }),
    ),
});

/** FormData -> plain strings for Zod (missing fields read as empty, like a blank input). */
export const formValues = (form: FormData, keys: readonly string[]) =>
  Object.fromEntries(keys.map((k) => [k, String(form.get(k) ?? "")]));

/** Search box text that is safe inside a PostgREST or() filter: letters, digits, spaces, ñ, - ' . only. */
export function searchTerm(q: unknown): string {
  return clean(String(q ?? ""))
    .replace(/[^\p{L}\p{N} .'-]/gu, "")
    .slice(0, 60);
}

/** `col.ilike."*term*"` for each column, joined for .or(). Empty string when there is no term. */
export function orIlike(columns: readonly string[], q: string): string {
  const term = searchTerm(q);
  if (!term) return "";
  return columns.map((c) => `${c}.ilike."*${term}*"`).join(",");
}

export const PAGE_SIZE = 25;

/** ?page= as a 1-based page number. */
export const pageOf = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
};
