import "server-only";
import { cache } from "react";
import { db } from "@/lib/db/server";
import { type PeriodStatus, type PeriodSummary, type Term, pickActivePeriod, semesterLabel } from "./label";

type Row = {
  status: PeriodStatus;
  semesters: { academic_year: string; term: Term; is_current: boolean } | null;
};

/**
 * The top bar's active-period badge. Admin pages only (the caller has passed requireAdmin()).
 * cache(): one query per request, however many components ask.
 */
export const activePeriod = cache(async function activePeriod(): Promise<{
  label: string;
  status: "open" | "draft" | "closed";
} | null> {
  const { data, error } = await db()
    .from("evaluation_periods")
    .select("status, semesters(academic_year, term, is_current)")
    .neq("status", "cancelled")
    .returns<Row[]>();
  if (error) throw new Error(`active period: ${error.message}`);
  const picked = pickActivePeriod(
    (data ?? [])
      .filter((r) => r.semesters)
      .map<PeriodSummary>((r) => ({
        status: r.status,
        term: r.semesters!.term,
        academicYear: r.semesters!.academic_year,
        isCurrent: r.semesters!.is_current,
      })),
  );
  if (!picked || picked.status === "cancelled") return null;
  return { label: semesterLabel(picked.term, picked.academicYear), status: picked.status };
});
