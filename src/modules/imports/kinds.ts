import { z } from "zod";
import {
  type SectionRef,
  clean,
  courseCode,
  courseKey,
  middleInitial,
  nameKey,
  parseDate,
  parseSection,
  sectionCode,
  suffix,
} from "./cells";

/**
 * The five things the SAO imports, in the order they depend on each other (docs/DECISIONS.md 17):
 * instructors and subjects first, then classes (which need both), then students, then irregular class lists.
 * Each kind lists its columns (the CSV template) and a Zod schema for one row. Both run in the browser for
 * the preview AND again on the server before anything is written.
 */

export type Column = { key: string; label: string; required: boolean; example: string; note?: string };

const text = (max: number, label: string) =>
  z
    .string()
    .transform(clean)
    .pipe(
      z
        .string()
        .min(1, { error: `${label} is missing` })
        .max(max, { error: `${label} is too long` }),
    );

const optional = (max: number, label: string) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().max(max, { error: `${label} is too long` }));

const college = z
  .string()
  .transform((v) => clean(v).toUpperCase())
  .pipe(z.string().regex(/^[A-Z]{2,10}$/, { error: "College must be a code like COT or CEAS" }));

const optionalCollege = z
  .string()
  .transform((v) => clean(v).toUpperCase())
  .pipe(z.union([z.literal(""), z.string().regex(/^[A-Z]{2,10}$/, { error: "College must be a code like COT" })]))
  .transform((v) => v || null);

const section = z.string().transform((v, ctx): SectionRef => {
  const s = parseSection(v);
  if (!s) {
    ctx.addIssue({
      code: "custom",
      message: clean(v) ? `Section "${clean(v)}" should look like BSIT 3A or BSIT 3A Night` : "Section is missing",
    });
    return z.NEVER;
  }
  return s;
});

const studentId = z
  .string()
  .transform(clean)
  .pipe(z.string().regex(/^\d{7}$/, { error: "Student ID must be 7 digits" }));

const course = z
  .string()
  .transform(courseCode)
  .pipe(z.string().min(1, { error: "Course code is missing" }).max(20, { error: "Course code is too long" }));

// --------------------------------------------------------------------------------------------------------------

export const instructorRow = z.object({
  college,
  last_name: text(80, "Last name"),
  first_name: text(80, "First name"),
  middle_initial: z.string().transform(middleInitial),
  academic_rank: optional(60, "Academic rank").transform((v) => v.toUpperCase() || null),
});

export const subjectRow = z.object({
  college,
  course_code: course,
  title: text(200, "Title"),
  units: z
    .string()
    .transform(clean)
    .pipe(
      z.union([z.literal(""), z.string().regex(/^\d{1,2}(\.\d)?$/, { error: "Units must be a number like 3 or 1.5" })]),
    )
    .transform((v) => (v ? Number(v) : null)),
});

export const classRow = z.object({
  section,
  course_code: course,
  instructor_last_name: text(80, "Instructor last name"),
  instructor_first_name: text(80, "Instructor first name"),
  subject_college: optionalCollege,
  instructor_college: optionalCollege,
});

export const studentRow = z
  .object({
    student_id: studentId,
    last_name: text(80, "Last name"),
    first_name: text(80, "First name"),
    middle_initial: z.string().transform(middleInitial),
    suffix: z
      .string()
      .transform(suffix)
      .refine((v) => v === null || v.length <= 5, { error: "Suffix is too long (JR, SR, III)" }),
    birthdate: z.string().transform((v, ctx) => {
      if (!clean(v)) return null;
      const d = parseDate(v);
      const year = d ? Number(d.slice(0, 4)) : 0;
      if (!d || year < 1940 || year > new Date().getFullYear() - 10) {
        ctx.addIssue({ code: "custom", message: "Birthdate must be a real date, e.g. 2005-03-14 or 03/14/2005" });
        return z.NEVER;
      }
      return d;
    }),
    /** Block section; empty for irregular students (their classes come from class lists). */
    section: z.string().transform((v, ctx): SectionRef | null => {
      if (!clean(v)) return null;
      const s = parseSection(v);
      if (!s) {
        ctx.addIssue({ code: "custom", message: `Section "${clean(v)}" should look like BSIT 3A or BSIT 3A Night` });
        return z.NEVER;
      }
      return s;
    }),
    /** Needed when there is no section (irregulars): it decides the student's college. */
    program: z.string().transform((v) => clean(v).toUpperCase() || null),
  })
  .refine((r) => r.section !== null || r.program !== null, {
    error: "Give a section (block students) or a program (irregular students)",
    path: ["section"],
  });

export const enrolmentRow = z.object({
  student_id: studentId,
  section,
  course_code: course,
  /** Only needed when two instructors teach the same course to the same section. */
  instructor_last_name: optional(80, "Instructor last name").transform((v) => v || null),
});

export type InstructorRow = z.output<typeof instructorRow>;
export type SubjectRow = z.output<typeof subjectRow>;
export type ClassRow = z.output<typeof classRow>;
export type StudentRow = z.output<typeof studentRow>;
export type EnrolmentRow = z.output<typeof enrolmentRow>;

// --------------------------------------------------------------------------------------------------------------

export const KIND_KEYS = ["instructors", "subjects", "classes", "students", "enrolments"] as const;
export type KindKey = (typeof KIND_KEYS)[number];

export type Kind<T> = {
  key: KindKey;
  label: string;
  /** One line under the dataset select. */
  description: string;
  /** Whether rows belong to the chosen semester (sections and classes are per semester). */
  perSemester: boolean;
  columns: Column[];
  /** Other header spellings the SAO's files use. */
  aliases: Record<string, string>;
  schema: z.ZodType<T, Record<string, string>>;
  /** Two rows with the same key are the same record: the second is reported as a duplicate. */
  key_of: (row: T) => string;
  /** How a row reads in the preview: [id-ish column, name, detail]. */
  preview: (row: Record<string, string>) => [string, string, string];
};

const NAME_ALIASES = {
  surname: "last_name",
  lastname: "last_name",
  family_name: "last_name",
  firstname: "first_name",
  given_name: "first_name",
  mi: "middle_initial",
  middle_name: "middle_initial",
  middlename: "middle_initial",
};

const instructors: Kind<InstructorRow> = {
  key: "instructors",
  label: "Instructors",
  description: "Teachers who will be rated, one row each, with their college.",
  perSemester: false,
  columns: [
    { key: "college", label: "College", required: true, example: "COT" },
    { key: "last_name", label: "Last name", required: true, example: "Dela Cruz" },
    { key: "first_name", label: "First name", required: true, example: "Juan" },
    { key: "middle_initial", label: "Middle initial", required: false, example: "A" },
    { key: "academic_rank", label: "Academic rank", required: false, example: "Instructor I" },
  ],
  aliases: { ...NAME_ALIASES, dept: "college", department: "college", rank: "academic_rank" },
  schema: instructorRow,
  key_of: (r) => `${r.college}|${nameKey(r.last_name)}|${nameKey(r.first_name)}`,
  preview: (r) => [r.college ?? "", `${r.last_name ?? ""}, ${r.first_name ?? ""}`, r.academic_rank ?? ""],
};

const subjects: Kind<SubjectRow> = {
  key: "subjects",
  label: "Subjects",
  description: "Courses offered, by the college that owns them. Lecture and lab count as one subject.",
  perSemester: false,
  columns: [
    { key: "college", label: "College", required: true, example: "COT" },
    { key: "course_code", label: "Course code", required: true, example: "IT 314" },
    { key: "title", label: "Title", required: true, example: "Web Systems and Technologies" },
    { key: "units", label: "Units", required: false, example: "3" },
  ],
  aliases: {
    dept: "college",
    department: "college",
    code: "course_code",
    subject_code: "course_code",
    course_no: "course_code",
    description: "title",
    descriptive_title: "title",
    subject_title: "title",
    course_title: "title",
  },
  schema: subjectRow,
  key_of: (r) => `${r.college}|${courseKey(r.course_code)}`,
  preview: (r) => [r.course_code ?? "", r.title ?? "", r.college ?? ""],
};

const classes: Kind<ClassRow> = {
  key: "classes",
  label: "Classes",
  description: "Who teaches what to which section this semester (the loading). Import instructors and subjects first.",
  perSemester: true,
  columns: [
    { key: "section", label: "Section", required: true, example: "BSIT 3A", note: "Add Night for night classes" },
    { key: "course_code", label: "Course code", required: true, example: "IT 314" },
    { key: "instructor_last_name", label: "Instructor last name", required: true, example: "Dela Cruz" },
    { key: "instructor_first_name", label: "Instructor first name", required: true, example: "Juan" },
    {
      key: "subject_college",
      label: "Subject college",
      required: false,
      example: "",
      note: "Only when the subject belongs to another college",
    },
    {
      key: "instructor_college",
      label: "Instructor college",
      required: false,
      example: "",
      note: "Only when two instructors share a name",
    },
  ],
  aliases: {
    year_and_section: "section",
    year_section: "section",
    block: "section",
    code: "course_code",
    subject_code: "course_code",
    teacher_last_name: "instructor_last_name",
    teacher_first_name: "instructor_first_name",
    faculty_last_name: "instructor_last_name",
    faculty_first_name: "instructor_first_name",
  },
  schema: classRow,
  key_of: (r) =>
    `${sectionCode(r.section)}|${courseKey(r.course_code)}|${nameKey(r.instructor_last_name)}|${nameKey(r.instructor_first_name)}`,
  preview: (r) => [
    r.section ?? "",
    r.course_code ?? "",
    `${r.instructor_last_name ?? ""}, ${r.instructor_first_name ?? ""}`,
  ],
};

const students: Kind<StudentRow> = {
  key: "students",
  label: "Students",
  description:
    "The MIS student list. Block students get every class of their section; leave the section empty for irregulars.",
  perSemester: true,
  columns: [
    { key: "student_id", label: "Student ID", required: true, example: "2301234", note: "7 digits" },
    { key: "last_name", label: "Last name", required: true, example: "Santos" },
    { key: "first_name", label: "First name", required: true, example: "Maria" },
    { key: "middle_initial", label: "Middle initial", required: false, example: "B" },
    { key: "suffix", label: "Suffix", required: false, example: "" },
    { key: "birthdate", label: "Birthdate", required: false, example: "2005-03-14", note: "YYYY-MM-DD or MM/DD/YYYY" },
    { key: "section", label: "Section", required: false, example: "BSIT 3A", note: "Empty for irregular students" },
    { key: "program", label: "Program", required: false, example: "BSIT", note: "Needed when the section is empty" },
  ],
  aliases: {
    ...NAME_ALIASES,
    id: "student_id",
    id_no: "student_id",
    id_number: "student_id",
    student_no: "student_id",
    student_number: "student_id",
    birthday: "birthdate",
    date_of_birth: "birthdate",
    dob: "birthdate",
    year_and_section: "section",
    year_section: "section",
    course: "program",
  },
  schema: studentRow,
  key_of: (r) => r.student_id,
  preview: (r) => [r.student_id ?? "", `${r.last_name ?? ""}, ${r.first_name ?? ""}`, r.section || r.program || ""],
};

const enrolments: Kind<EnrolmentRow> = {
  key: "enrolments",
  label: "Irregular class lists",
  description:
    "Extra classes for irregular students: one row per student per class. Import classes and students first.",
  perSemester: true,
  columns: [
    { key: "student_id", label: "Student ID", required: true, example: "2301234" },
    {
      key: "section",
      label: "Class section",
      required: true,
      example: "BSIT 2B",
      note: "The section the class is held for",
    },
    { key: "course_code", label: "Course code", required: true, example: "IT 211" },
    {
      key: "instructor_last_name",
      label: "Instructor last name",
      required: false,
      example: "",
      note: "Only when two instructors teach that course to the section",
    },
  ],
  aliases: {
    id: "student_id",
    id_no: "student_id",
    id_number: "student_id",
    student_no: "student_id",
    student_number: "student_id",
    code: "course_code",
    subject_code: "course_code",
    class_section: "section",
    year_and_section: "section",
    year_section: "section",
    teacher_last_name: "instructor_last_name",
  },
  schema: enrolmentRow,
  key_of: (r) => `${r.student_id}|${sectionCode(r.section)}|${courseKey(r.course_code)}`,
  preview: (r) => [r.student_id ?? "", r.course_code ?? "", r.section ?? ""],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a table of kinds with different row types
export const KINDS: Record<KindKey, Kind<any>> = { instructors, subjects, classes, students, enrolments };

export const isKind = (v: unknown): v is KindKey => (KIND_KEYS as readonly unknown[]).includes(v);
