import "server-only";
import { db } from "@/lib/db/server";
import { orIlike } from "@/modules/records/forms";
import { reportName } from "@/modules/sast/scoring";

/** Problem reports for the SAO. Admin pages only. */

export type ProblemFilter = "new" | "solved" | "all";

export type ProblemItem = {
  id: number;
  createdAt: string;
  category: string | null;
  page: string;
  message: string;
  solvedAt: string | null;
  solvedBy: string | null;
  /** The signed-in student who sent it, or what was typed on a sign-in page. */
  student: { name: string; studentId: string; collegeCode: string } | null;
  typedStudentId: string | null;
};

type Row = {
  id: number;
  created_at: string;
  category: string | null;
  page: string;
  message: string;
  solved_at: string | null;
  typed_student_id: string | null;
  admins: { display_name: string } | null;
  students: {
    student_id: string;
    last_name: string;
    first_name: string;
    middle_initial: string | null;
    colleges: { code: string } | null;
  } | null;
};

const SELECT =
  "id, created_at, category, page, message, solved_at, typed_student_id, admins(display_name), " +
  "students(student_id, last_name, first_name, middle_initial, colleges(code))";

const toItem = (r: Row): ProblemItem => ({
  id: r.id,
  createdAt: r.created_at,
  category: r.category,
  page: r.page,
  message: r.message,
  solvedAt: r.solved_at,
  solvedBy: r.admins?.display_name ?? null,
  student: r.students
    ? {
        name: reportName(r.students),
        studentId: r.students.student_id,
        collegeCode: r.students.colleges?.code ?? "",
      }
    : null,
  typedStudentId: r.typed_student_id,
});

export const PROBLEMS_PAGE = 25;

/** Newest first. Search matches the message or the typed Student ID. */
export async function listProblems(filter: ProblemFilter, q: string, page: number) {
  let query = db()
    .from("problem_reports")
    .select(SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PROBLEMS_PAGE, page * PROBLEMS_PAGE - 1);
  if (filter === "new") query = query.is("solved_at", null);
  if (filter === "solved") query = query.not("solved_at", "is", null);
  const search = orIlike(["message", "typed_student_id"], q);
  if (search) query = query.or(search);
  const { data, error, count } = await query;
  if (error) throw new Error(`problem reports: ${error.message}`);
  return { items: ((data ?? []) as unknown as Row[]).map(toItem), total: count ?? 0 };
}

export async function getProblem(id: number): Promise<ProblemItem | null> {
  const { data, error } = await db().from("problem_reports").select(SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(`problem report: ${error.message}`);
  return data ? toItem(data as unknown as Row) : null;
}

export async function unsolvedCount(): Promise<number> {
  const { count, error } = await db()
    .from("problem_reports")
    .select("id", { count: "exact", head: true })
    .is("solved_at", null);
  if (error) throw new Error(`problem reports: ${error.message}`);
  return count ?? 0;
}
