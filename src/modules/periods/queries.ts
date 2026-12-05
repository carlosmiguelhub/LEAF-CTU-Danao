import "server-only";
import { db } from "@/lib/db/server";
import { type PeriodStatus, type Term, semesterLabel } from "./label";

/** Reads for /admin/periods. Admin pages only (the caller has passed requireAdmin()). */

export type PeriodItem = {
  id: number;
  status: PeriodStatus;
  label: string;
  academicYear: string;
  term: Term;
  semesterId: number;
  isCurrentSemester: boolean;
  colleges: { id: number; code: string }[];
  opensAt: string | null;
  closesAt: string | null;
  openedAt: string | null;
  closedAt: string | null;
  cancelledAt: string | null;
  /** Draft: classes opening would freeze now. Otherwise: classes frozen into the period. */
  classes: number;
  /** Counted forms (submitted, not voided). */
  submitted: number;
  /** Open periods: students who still have a form to do (the close warning). */
  studentsLeft: number;
};

type Row = {
  id: number;
  status: PeriodStatus;
  opens_at: string | null;
  closes_at: string | null;
  opened_at: string | null;
  closed_at: string | null;
  cancelled_at: string | null;
  semesters: { id: number; academic_year: string; term: Term; is_current: boolean } | null;
  period_colleges: { colleges: { id: number; code: string } | null }[];
};

const rpcInt = async (fn: string, args: Record<string, unknown>) => {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return Number(data ?? 0);
};

/**
 * Closes any open period whose end date has passed, so the page never shows one as open after its time.
 * The scheduled job does the same (src/app/api/cron/close-periods); students can't save after closes_at anyway.
 */
export async function closeDuePeriods(): Promise<number> {
  return rpcInt("close_due_periods", {});
}

/** Every period, newest first, with its counts. There is at most one per semester, so this stays small. */
export async function listPeriods(): Promise<PeriodItem[]> {
  const { data, error } = await db()
    .from("evaluation_periods")
    .select(
      "id, status, opens_at, closes_at, opened_at, closed_at, cancelled_at, semesters(id, academic_year, term, is_current), period_colleges(colleges(id, code))",
    )
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`periods: ${error.message}`);

  return Promise.all(
    (data as unknown as Row[]).map(async (r) => {
      const live = r.status !== "cancelled";
      const [classes, submitted, studentsLeft] = await Promise.all([
        live ? rpcInt("period_class_count", { p_period: r.id }) : 0,
        r.status === "open" || r.status === "closed" ? countSubmitted(r.id) : 0,
        r.status === "open" ? rpcInt("period_students_left", { p_period: r.id }) : 0,
      ]);
      return {
        id: r.id,
        status: r.status,
        label: r.semesters ? semesterLabel(r.semesters.term, r.semesters.academic_year) : "Unknown semester",
        academicYear: r.semesters?.academic_year ?? "",
        term: r.semesters?.term ?? "1st",
        semesterId: r.semesters?.id ?? 0,
        isCurrentSemester: r.semesters?.is_current ?? false,
        colleges: r.period_colleges
          .map((pc) => pc.colleges)
          .filter((c): c is { id: number; code: string } => !!c)
          .sort((a, b) => a.code.localeCompare(b.code)),
        opensAt: r.opens_at,
        closesAt: r.closes_at,
        openedAt: r.opened_at,
        closedAt: r.closed_at,
        cancelledAt: r.cancelled_at,
        classes,
        submitted,
        studentsLeft,
      };
    }),
  );
}

async function countSubmitted(period: number): Promise<number> {
  const { count, error } = await db()
    .from("responses")
    .select("id", { count: "exact", head: true })
    .eq("period_id", period)
    .eq("status", "submitted")
    .is("voided_at", null);
  if (error) throw new Error(`submitted forms: ${error.message}`);
  return count ?? 0;
}
