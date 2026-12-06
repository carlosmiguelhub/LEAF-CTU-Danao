import "server-only";
import { fetchAll } from "@/lib/db/fetch-all";
import { db } from "@/lib/db/server";
import { type Term, reportSemesterLabel, semesterLabel } from "@/modules/periods/label";
import { reportName } from "@/modules/sast/scoring";
import {
  type CollegeInfo,
  type ProgressRow,
  type ReminderStudent,
  type RosterStatus,
  type SectionInfo,
  rosterStatus,
} from "./summary";

/** Reads for Progress and the dashboard. Admin pages only (the caller has passed requireAdmin()). Counts only. */

export type PeriodOption = {
  id: number;
  label: string;
  /** "2026-2027 (1st Semester)", for the printed reports. */
  reportLabel: string;
  status: "open" | "closed";
  semesterId: number;
  opensAt: string | null;
  closesAt: string | null;
  closedAt: string | null;
};

/** Periods with forms to count (open or closed), newest first. At most one per semester, so this stays small. */
export async function countedPeriods(): Promise<PeriodOption[]> {
  const { data, error } = await db()
    .from("evaluation_periods")
    .select("id, status, opens_at, closes_at, opened_at, closed_at, semesters(id, academic_year, term)")
    .in("status", ["open", "closed"])
    .order("opened_at", { ascending: false });
  if (error) throw new Error(`periods: ${error.message}`);
  return (data ?? []).map((r) => {
    const s = r.semesters as unknown as { id: number; academic_year: string; term: Term };
    return {
      id: r.id,
      label: semesterLabel(s.term, s.academic_year),
      reportLabel: reportSemesterLabel(s.term, s.academic_year),
      status: r.status as "open" | "closed",
      semesterId: s.id,
      opensAt: r.opens_at,
      closesAt: r.closes_at,
      closedAt: r.closed_at,
    };
  });
}

/** The period asked for, else the open one, else the latest closed one. */
export function pickPeriod(periods: readonly PeriodOption[], wanted: number | null): PeriodOption | null {
  return periods.find((p) => p.id === wanted) ?? periods.find((p) => p.status === "open") ?? periods[0] ?? null;
}

export async function progressRows(periodId: number): Promise<ProgressRow[]> {
  type Db = {
    student_id: number;
    section_id: number;
    due: number;
    submitted: number;
    started: number;
    not_mine: number;
    claimed: boolean;
  };
  const rows = await fetchAll<Db>(
    (from, to) =>
      db()
        .rpc("period_progress_rows", { p_period: periodId })
        .order("section_id")
        .order("student_id")
        .range(from, to) as unknown as PromiseLike<{ data: Db[] | null; error: { message: string } | null }>,
    "progress",
  );
  return rows.map((r) => ({
    studentId: r.student_id,
    sectionId: r.section_id,
    due: r.due,
    submitted: r.submitted,
    started: r.started,
    notMine: r.not_mine,
    claimed: r.claimed,
  }));
}

export async function semesterSections(semesterId: number): Promise<SectionInfo[]> {
  const rows = await fetchAll<{ id: number; code: string; college_id: number }>(
    (from, to) =>
      db().from("sections").select("id, code, college_id").eq("semester_id", semesterId).order("id").range(from, to),
    "sections",
  );
  return rows.map((r) => ({ id: r.id, code: r.code, collegeId: r.college_id }));
}

export async function allColleges(): Promise<CollegeInfo[]> {
  const { data, error } = await db().from("colleges").select("id, code, name").order("code");
  if (error) throw new Error(`colleges: ${error.message}`);
  return data ?? [];
}

export type InstructorProgress = {
  instructorId: number;
  name: string;
  collegeCode: string;
  classes: number;
  due: number;
  submitted: number;
  notMine: number;
};

/** Forms received per instructor, furthest behind first. */
export async function instructorProgress(periodId: number): Promise<InstructorProgress[]> {
  type Db = {
    instructor_id: number;
    last_name: string;
    first_name: string;
    middle_initial: string | null;
    college_code: string | null;
    classes: number;
    due: number;
    submitted: number;
    not_mine: number;
  };
  const rows = await fetchAll<Db>(
    (from, to) =>
      db()
        .rpc("period_instructor_progress", { p_period: periodId })
        .order("instructor_id")
        .range(from, to) as unknown as PromiseLike<{ data: Db[] | null; error: { message: string } | null }>,
    "instructor progress",
  );
  return rows.map((r) => ({
    instructorId: r.instructor_id,
    name: reportName(r),
    collegeCode: r.college_code ?? "",
    classes: r.classes,
    due: r.due,
    submitted: r.submitted,
    notMine: r.not_mine,
  }));
}

type StudentName = {
  id: number;
  student_id: string;
  last_name: string;
  first_name: string;
  middle_initial: string | null;
};

/** Names for a set of student row ids, in batches (a URL can only hold so many ids). */
async function studentNames(ids: readonly number[]): Promise<Map<number, StudentName>> {
  const out = new Map<number, StudentName>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db()
      .from("students")
      .select("id, student_id, last_name, first_name, middle_initial")
      .in("id", ids.slice(i, i + 200));
    if (error) throw new Error(`students: ${error.message}`);
    for (const s of data ?? []) out.set(s.id, s);
  }
  return out;
}

export type RosterEntry = {
  id: number;
  studentId: string;
  name: string;
  status: RosterStatus;
  due: number;
  submitted: number;
  notMine: number;
};

/** One section's students and where each stands on that section's classes. Names and status, no answers. */
export async function sectionRoster(rows: readonly ProgressRow[], sectionId: number): Promise<RosterEntry[]> {
  const mine = rows.filter((r) => r.sectionId === sectionId);
  const names = await studentNames(mine.map((r) => r.studentId));
  return mine
    .map((r) => {
      const s = names.get(r.studentId);
      return {
        id: r.studentId,
        studentId: s?.student_id ?? "",
        name: s ? reportName(s) : "(deleted)",
        status: rosterStatus(r),
        due: r.due,
        submitted: r.submitted,
        notMine: r.notMine,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** Students not done, with their sections and forms left, for the reminder CSV. */
export async function reminderStudents(
  rows: readonly ProgressRow[],
  sections: readonly SectionInfo[],
): Promise<ReminderStudent[]> {
  const code = new Map(sections.map((s) => [s.id, s.code]));
  const per = new Map<number, ProgressRow[]>();
  for (const r of rows) per.set(r.studentId, [...(per.get(r.studentId) ?? []), r]);
  const notDone = [...per.entries()].filter(([, rs]) => rs.some((r) => rosterStatus(r) !== "done"));
  const names = await studentNames(notDone.map(([id]) => id));
  return notDone.map(([id, rs]) => {
    const s = names.get(id);
    const sum = rs.reduce(
      (t, r) => ({ due: t.due + r.due, submitted: t.submitted + r.submitted, started: t.started + r.started }),
      { due: 0, submitted: 0, started: 0 },
    );
    return {
      studentId: s?.student_id ?? "",
      name: s ? reportName(s) : "(deleted)",
      sections: rs.map((r) => code.get(r.sectionId) ?? "").sort(),
      left: sum.due - sum.submitted,
      status: rosterStatus({ ...sum, claimed: rs[0]!.claimed }),
    };
  });
}
