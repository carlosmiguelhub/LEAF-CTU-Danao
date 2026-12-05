import "server-only";
import { db } from "@/lib/db/server";
import { type Term, semesterLabel } from "./label";

export type SemesterOption = { id: number; label: string; isCurrent: boolean };

const TERM_ORDER: Record<Term, number> = { "1st": 1, "2nd": 2, summer: 3 };

/** All semesters, newest first, for term pickers. Admin pages only. */
export async function listSemesters(): Promise<SemesterOption[]> {
  const { data, error } = await db().from("semesters").select("id, academic_year, term, is_current");
  if (error) throw new Error(`semesters: ${error.message}`);
  return (data ?? [])
    .sort(
      (a, b) =>
        b.academic_year.localeCompare(a.academic_year) || TERM_ORDER[b.term as Term] - TERM_ORDER[a.term as Term],
    )
    .map((s) => ({ id: s.id, label: semesterLabel(s.term, s.academic_year), isCurrent: s.is_current }));
}
