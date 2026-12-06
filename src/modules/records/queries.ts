import "server-only";
import { type Embedded, hasEmbedded } from "@/lib/db/embed";
import { fetchAll } from "@/lib/db/fetch-all";
import { db } from "@/lib/db/server";
import { reportName } from "@/modules/sast/scoring";
import { PAGE_SIZE, orIlike } from "./forms";
import type { RecordsParams } from "./params";

/**
 * Reads for the Records tabs and drawers. Admin pages only (the caller has passed requireAdmin()).
 * Never selects scores or answers: a student's drawer lists their classes and each form's status only.
 */

/** Throws on error. data is unknown: without generated types PostgREST types to-one embeds as arrays, so each
 * read casts to the shape it selected. */
const check = (r: { data: unknown; error: { message: string } | null; count?: number | null }, what: string) => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return { data: r.data, count: r.count ?? 0 };
};

const range = (page: number) => [(page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1] as const;

/** [{ count: n }] -> n, for PostgREST count embeds. */
const n = (v: { count: number }[] | null | undefined) => v?.[0]?.count ?? 0;

export type Option = { id: number; label: string };

export async function collegeOptions(): Promise<(Option & { code: string })[]> {
  const { data } = check(await db().from("colleges").select("id, code, name").order("code"), "colleges");
  return (data as { id: number; code: string; name: string }[]).map((c) => ({
    id: c.id,
    code: c.code,
    label: `${c.code} · ${c.name}`,
  }));
}

// ---- Instructors --------------------------------------------------------------------------------------------

export type InstructorItem = {
  id: number;
  name: string;
  collegeId: number;
  college: string;
  rank: string | null;
  classes: number;
  last_name: string;
  first_name: string;
  middle_initial: string | null;
};

type InstructorRowDb = {
  id: number;
  college_id: number;
  last_name: string;
  first_name: string;
  middle_initial: string | null;
  academic_rank: string | null;
  colleges: { code: string } | null;
  classes: { count: number }[];
};

const toInstructor = (r: InstructorRowDb): InstructorItem => ({
  id: r.id,
  name: reportName(r),
  collegeId: r.college_id,
  college: r.colleges?.code ?? "",
  rank: r.academic_rank,
  classes: n(r.classes),
  last_name: r.last_name,
  first_name: r.first_name,
  middle_initial: r.middle_initial,
});

const INSTRUCTOR_COLS =
  "id, college_id, last_name, first_name, middle_initial, academic_rank, colleges(code), classes(count)";

export async function listInstructors(p: RecordsParams) {
  let q = db().from("instructors").select(INSTRUCTOR_COLS, { count: "exact" });
  if (p.college) q = q.eq("college_id", p.college);
  const or = orIlike(["last_name", "first_name"], p.q);
  if (or) q = q.or(or);
  const r = check(
    await q
      .order("last_name")
      .order("first_name")
      .range(...range(p.page)),
    "instructors",
  );
  return { rows: (r.data as InstructorRowDb[]).map(toInstructor), total: r.count };
}

export async function getInstructor(id: number): Promise<InstructorItem | null> {
  const r = check(await db().from("instructors").select(INSTRUCTOR_COLS).eq("id", id).maybeSingle(), "instructor");
  return r.data ? toInstructor(r.data as InstructorRowDb) : null;
}

// ---- Subjects -----------------------------------------------------------------------------------------------

export type SubjectItem = {
  id: number;
  collegeId: number;
  college: string;
  courseCode: string;
  title: string;
  units: number | null;
  classes: number;
};

type SubjectRowDb = {
  id: number;
  college_id: number;
  course_code: string;
  title: string;
  units: string | null;
  colleges: { code: string } | null;
  classes: { count: number }[];
};

const toSubject = (r: SubjectRowDb): SubjectItem => ({
  id: r.id,
  collegeId: r.college_id,
  college: r.colleges?.code ?? "",
  courseCode: r.course_code,
  title: r.title,
  units: r.units === null ? null : Number(r.units),
  classes: n(r.classes),
});

const SUBJECT_COLS = "id, college_id, course_code, title, units, colleges(code), classes(count)";

export async function listSubjects(p: RecordsParams) {
  let q = db().from("subjects").select(SUBJECT_COLS, { count: "exact" });
  if (p.college) q = q.eq("college_id", p.college);
  const or = orIlike(["course_code", "title"], p.q);
  if (or) q = q.or(or);
  const r = check(await q.order("course_code").range(...range(p.page)), "subjects");
  return { rows: (r.data as SubjectRowDb[]).map(toSubject), total: r.count };
}

export async function getSubject(id: number): Promise<SubjectItem | null> {
  const r = check(await db().from("subjects").select(SUBJECT_COLS).eq("id", id).maybeSingle(), "subject");
  return r.data ? toSubject(r.data as SubjectRowDb) : null;
}

// ---- Students -----------------------------------------------------------------------------------------------

export type StudentItem = {
  id: number;
  studentId: string;
  name: string;
  collegeId: number;
  college: string;
  claimedAt: string | null;
  /** Section codes in the given semester. */
  sections: string[];
  last_name: string;
  first_name: string;
  middle_initial: string | null;
  suffix: string | null;
  hasBirthdate: boolean;
};

type StudentRowDb = {
  id: number;
  student_id: string;
  last_name: string;
  first_name: string;
  middle_initial: string | null;
  suffix: string | null;
  college_id: number;
  claimed_at: string | null;
  birthdate_hash: string | null;
  colleges: { code: string } | null;
  student_sections: { sections: { code: string; semester_id: number } | null }[];
};

const toStudent = (r: StudentRowDb, semester: number | null): StudentItem => ({
  id: r.id,
  studentId: r.student_id,
  name: `${reportName(r)}${r.suffix ? ` ${r.suffix}` : ""}`,
  collegeId: r.college_id,
  college: r.colleges?.code ?? "",
  claimedAt: r.claimed_at,
  sections: r.student_sections
    .map((s) => s.sections)
    .filter((s): s is { code: string; semester_id: number } => !!s && (semester === null || s.semester_id === semester))
    .map((s) => s.code),
  last_name: r.last_name,
  first_name: r.first_name,
  middle_initial: r.middle_initial,
  suffix: r.suffix,
  hasBirthdate: r.birthdate_hash !== null,
});

// birthdate_hash is read only to show "on file" / "missing"; it never leaves the server.
const STUDENT_COLS =
  "id, student_id, last_name, first_name, middle_initial, suffix, college_id, claimed_at, birthdate_hash, colleges(code), student_sections(sections(code, semester_id))";

export async function listStudents(p: RecordsParams, semester: number | null) {
  let q = db().from("students").select(STUDENT_COLS, { count: "exact" });
  if (p.college) q = q.eq("college_id", p.college);
  const or = orIlike(["student_id", "last_name", "first_name"], p.q);
  if (or) q = q.or(or);
  const r = check(
    await q
      .order("last_name")
      .order("first_name")
      .range(...range(p.page)),
    "students",
  );
  return { rows: (r.data as StudentRowDb[]).map((s) => toStudent(s, semester)), total: r.count };
}

export async function getStudent(id: number, semester: number | null): Promise<StudentItem | null> {
  const r = check(await db().from("students").select(STUDENT_COLS).eq("id", id).maybeSingle(), "student");
  return r.data ? toStudent(r.data as StudentRowDb, semester) : null;
}

export type StudentClass = {
  enrolmentId: number;
  label: string;
  source: "section" | "list";
  forms: {
    id: string;
    status: "in_progress" | "submitted";
    submittedAt: string | null;
    voidedAt: string | null;
    voidReason: string | null;
  }[];
};

/** A student's classes (all semesters) and the status of each form. No scores, no answers. */
export async function studentClasses(studentId: number): Promise<StudentClass[]> {
  const r = check(
    await db()
      .from("enrolments")
      .select(
        "id, source, classes(semester_id, subjects(course_code), sections(code), instructors(last_name, first_name, middle_initial)), responses(id, status, submitted_at, voided_at, void_reason)",
      )
      .eq("student_id", studentId)
      .order("id", { ascending: false }),
    "student classes",
  );
  type Row = {
    id: number;
    source: "section" | "list";
    classes: {
      subjects: { course_code: string } | null;
      sections: { code: string } | null;
      instructors: { last_name: string; first_name: string; middle_initial: string | null } | null;
    } | null;
    responses: {
      id: string;
      status: "in_progress" | "submitted";
      submitted_at: string | null;
      voided_at: string | null;
      void_reason: string | null;
    }[];
  };
  return (r.data as Row[]).map((e) => ({
    enrolmentId: e.id,
    source: e.source,
    label: [
      e.classes?.subjects?.course_code,
      e.classes?.sections?.code,
      e.classes?.instructors ? reportName(e.classes.instructors) : null,
    ]
      .filter(Boolean)
      .join(" · "),
    forms: e.responses.map((f) => ({
      id: f.id,
      status: f.status,
      submittedAt: f.submitted_at,
      voidedAt: f.voided_at,
      voidReason: f.void_reason,
    })),
  }));
}

// ---- Colleges & programs ------------------------------------------------------------------------------------

export type CollegeItem = {
  id: number;
  code: string;
  name: string;
  programs: { id: number; code: string; name: string }[];
  instructors: number;
  students: number;
};

export async function listColleges(): Promise<CollegeItem[]> {
  const r = check(
    await db()
      .from("colleges")
      .select("id, code, name, programs(id, code, name), instructors(count), students(count)")
      .order("code"),
    "colleges",
  );
  type Row = {
    id: number;
    code: string;
    name: string;
    programs: { id: number; code: string; name: string }[];
    instructors: { count: number }[];
    students: { count: number }[];
  };
  return (r.data as Row[]).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    programs: [...c.programs].sort((a, b) => a.code.localeCompare(b.code)),
    instructors: n(c.instructors),
    students: n(c.students),
  }));
}

export async function getProgram(id: number) {
  const r = check(
    await db().from("programs").select("id, college_id, code, name, sections(count)").eq("id", id).maybeSingle(),
    "program",
  );
  const p = r.data as {
    id: number;
    college_id: number;
    code: string;
    name: string;
    sections: { count: number }[];
  } | null;
  return p ? { id: p.id, collegeId: p.college_id, code: p.code, name: p.name, sections: n(p.sections) } : null;
}

// ---- Classes ------------------------------------------------------------------------------------------------

export type ClassItem = {
  id: number;
  section: string;
  courseCode: string;
  title: string;
  instructor: string;
  students: number;
  inPeriod: boolean;
};

type ClassRowDb = {
  id: number;
  sections: { code: string; college_id: number } | null;
  subjects: { course_code: string; title: string } | null;
  instructors: { last_name: string; first_name: string; middle_initial: string | null } | null;
  enrolments: { count: number }[];
  /** One-to-one (a class is in at most one period): an object or null, not a list. */
  period_classes: Embedded<{ period_id: number }>;
};

const CLASS_COLS =
  "id, sections!inner(code, college_id), subjects(course_code, title), instructors(last_name, first_name, middle_initial), enrolments(count), period_classes(period_id)";

const toClass = (c: ClassRowDb): ClassItem => ({
  id: c.id,
  section: c.sections?.code ?? "",
  courseCode: c.subjects?.course_code ?? "",
  title: c.subjects?.title ?? "",
  instructor: c.instructors ? reportName(c.instructors) : "",
  students: n(c.enrolments),
  inPeriod: hasEmbedded(c.period_classes),
});

export async function listClasses(p: RecordsParams, semester: number) {
  let q = db().from("classes").select(CLASS_COLS, { count: "exact" }).eq("semester_id", semester);
  if (p.college) q = q.eq("sections.college_id", p.college);
  if (p.q) q = q.ilike("sections.code", `%${p.q}%`);
  const r = check(await q.order("id").range(...range(p.page)), "classes");
  return { rows: (r.data as ClassRowDb[]).map(toClass), total: r.count };
}

export async function getClass(id: number): Promise<ClassItem | null> {
  const r = check(await db().from("classes").select(CLASS_COLS).eq("id", id).maybeSingle(), "class");
  return r.data ? toClass(r.data as ClassRowDb) : null;
}

/** Instructors and subjects for the add-class drawer, labelled with their college. */
export async function classChoices() {
  type I = {
    id: number;
    last_name: string;
    first_name: string;
    middle_initial: string | null;
    colleges: { code: string } | null;
  };
  type S = { id: number; course_code: string; title: string; colleges: { code: string } | null };
  const [i, s] = await Promise.all([
    fetchAll<I>(
      (a, b) =>
        db()
          .from("instructors")
          .select("id, last_name, first_name, middle_initial, colleges(code)")
          .order("last_name")
          .order("id")
          .range(a, b)
          .returns<I[]>(),
      "instructors",
    ),
    fetchAll<S>(
      (a, b) =>
        db()
          .from("subjects")
          .select("id, course_code, title, colleges(code)")
          .order("course_code")
          .order("id")
          .range(a, b)
          .returns<S[]>(),
      "subjects",
    ),
  ]);
  return {
    instructors: i.map((x) => ({ id: x.id, label: `${reportName(x)} (${x.colleges?.code ?? ""})` })),
    subjects: s.map((x) => ({ id: x.id, label: `${x.course_code} · ${x.title} (${x.colleges?.code ?? ""})` })),
  };
}
