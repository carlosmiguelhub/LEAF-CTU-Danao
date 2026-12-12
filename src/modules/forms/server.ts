import "server-only";
import { db } from "@/lib/db/server";
import { type Term, semesterLabel } from "@/modules/periods/label";
import { reportName } from "@/modules/sast/scoring";
import type { Score } from "@/modules/sast/instrument";
import { type DbFormRow, type FormCard, toCard } from "./summary";

/** Student-side reads. Callers have passed requireStudent(); every function takes that student's row id. */

export type OpenPeriod = {
  id: number;
  label: string;
  opensAt: string | null;
  closesAt: string | null;
  started: boolean;
};

/**
 * The open period (there is at most one), whether or not its start date has come. Also read by the public landing
 * page: the semester and its dates are the only thing LEAF shows before sign-in.
 */
export async function openPeriod(): Promise<OpenPeriod | null> {
  const { data, error } = await db()
    .from("evaluation_periods")
    .select("id, opens_at, closes_at, semesters(academic_year, term)")
    .eq("status", "open")
    .maybeSingle();
  if (error) throw new Error(`open period: ${error.message}`);
  if (!data) return null;
  const s = data.semesters as unknown as { academic_year: string; term: Term } | null;
  return {
    id: data.id,
    label: s ? semesterLabel(s.term, s.academic_year) : "This semester",
    opensAt: data.opens_at,
    closesAt: data.closes_at,
    started: !data.opens_at || new Date(data.opens_at) <= new Date(),
  };
}

export async function myForms(studentRowId: number): Promise<FormCard[]> {
  const { data, error } = await db().rpc("student_my_forms", { p_student: studentRowId });
  if (error) throw new Error(`my forms: ${error.message}`);
  return ((data ?? []) as DbFormRow[]).map(toCard);
}

export type FormState = {
  status: "not_started" | "in_progress" | "done";
  answers: Record<number, Score>;
  comment: string;
  courseCode: string;
  title: string;
  section: string;
  instructor: string;
};

/** One form for the rating screen, or null when it isn't open to this student. Never a score. */
export async function formState(studentRowId: number, classId: number): Promise<FormState | null> {
  const { data, error } = await db().rpc("student_form_state", { p_student: studentRowId, p_class: classId });
  if (error) throw new Error(`form: ${error.message}`);
  if (!data) return null;
  const d = data as {
    status: FormState["status"];
    answers: Record<string, number>;
    comment: string | null;
    class: {
      course_code: string;
      title: string;
      section: string;
      last_name: string;
      first_name: string;
      middle_initial: string | null;
    };
  };
  return {
    status: d.status,
    answers: Object.fromEntries(Object.entries(d.answers).map(([k, v]) => [Number(k), v as Score])),
    comment: d.comment ?? "",
    courseCode: d.class.course_code,
    title: d.class.title,
    section: d.class.section,
    instructor: reportName(d.class),
  };
}
