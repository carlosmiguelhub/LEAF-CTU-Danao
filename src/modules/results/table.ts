import { type PartTotals, type Result, resultFromTotals } from "@/modules/sast/aggregate";
import { reportName, showMean } from "@/modules/sast/scoring";
import type { ResultsParams, ResultsSort } from "./params";

/**
 * The consolidated results table: pure functions over what the database added up. Means come from
 * src/modules/sast (resultFromTotals); nothing here rounds.
 */

/** An instructor as the period sees them: frozen at close, else as the record is now. */
export type ResultPerson = {
  instructorId: number;
  /** "DELA CRUZ, JUAN A." */
  name: string;
  rank: string | null;
  collegeId: number | null;
  collegeCode: string;
  collegeName: string;
  /** Programs of the sections they taught this period. */
  programIds: number[];
};

export type InstructorRow = ResultPerson & { result: Result };

/** A row of period_result_instructors. */
export type PersonDb = {
  instructor_id: number;
  last_name: string;
  first_name: string;
  middle_initial: string | null;
  academic_rank: string | null;
  college_id: number | null;
  college_code: string | null;
  college_name: string | null;
  program_ids: number[] | null;
};

export const personFromDb = (r: PersonDb): ResultPerson => ({
  instructorId: r.instructor_id,
  name: reportName(r),
  rank: r.academic_rank,
  collegeId: r.college_id,
  collegeCode: r.college_code ?? "",
  collegeName: r.college_name ?? "",
  programIds: r.program_ids ?? [],
});

/** A row of period_instructor_sums. */
export type SumDb = { instructor_id: number; part: 1 | 2 | 3; forms: number; score_sum: number; answers: number };

export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "en");

/**
 * One row per instructor with counted forms, alphabetical. Instructors with classes but no counted forms are
 * left out: there is nothing to report for them (docs/SPEC.md > Consolidated report).
 */
export function buildRows(people: readonly ResultPerson[], totals: ReadonlyMap<number, PartTotals[]>): InstructorRow[] {
  return people
    .filter((p) => (totals.get(p.instructorId)?.length ?? 0) > 0)
    .map((p) => ({ ...p, result: resultFromTotals(totals.get(p.instructorId)!) }))
    .sort(byName);
}

/** College, program, flagged-only and a name (or college code) search. */
export function filterRows(
  rows: readonly InstructorRow[],
  f: Pick<ResultsParams, "college" | "program" | "flagged" | "q">,
): InstructorRow[] {
  const q = f.q.trim().toUpperCase();
  return rows.filter(
    (r) =>
      (!f.college || r.collegeId === f.college) &&
      (!f.program || r.programIds.includes(f.program)) &&
      (!f.flagged || r.result.flagged) &&
      (!q || r.name.includes(q) || r.collegeCode.toUpperCase() === q),
  );
}

/** Name order, or by overall mean (ties by name, so the order never jumps between page loads). */
export function sortRows(rows: readonly InstructorRow[], sort: ResultsSort): InstructorRow[] {
  const out = [...rows];
  if (sort === "name") return out.sort(byName);
  const dir = sort === "high" ? -1 : 1;
  return out.sort((a, b) => dir * (a.result.overall.mean - b.result.overall.mean) || byName(a, b));
}

export const RESULTS_PAGE_SIZE = 50;

/** The page asked for, moved back inside the list if it ran past the end. */
export function pageOf<T>(rows: readonly T[], page: number, size = RESULTS_PAGE_SIZE): { rows: T[]; page: number } {
  const last = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), last);
  return { rows: rows.slice((p - 1) * size, p * size), page: p };
}

export const flaggedCount = (rows: readonly InstructorRow[]) => rows.filter((r) => r.result.flagged).length;

/** CSV rows (for toCsv) of the table as filtered and sorted on screen. */
export function resultsCsv(rows: readonly InstructorRow[], provisional: boolean): string[][] {
  return [
    [
      "No.",
      "Instructor",
      "College",
      "Management",
      "VD",
      "Performance",
      "VD",
      "Personality",
      "VD",
      "Overall",
      "VD",
      "Forms counted",
      "Flagged",
      "Status",
    ],
    ...rows.map((r, i) => [
      String(i + 1),
      r.name,
      r.collegeCode,
      ...r.result.parts.flatMap((p) => [showMean(p.mean), p.vd]),
      showMean(r.result.overall.mean),
      r.result.overall.vd,
      String(r.result.forms),
      r.result.flagged ? "Yes" : "No",
      provisional ? "Provisional (period still open)" : "Final",
    ]),
  ];
}

/** Rows from period_instructor_sums, grouped per instructor. */
export function totalsByInstructor(sums: readonly SumDb[]): Map<number, PartTotals[]> {
  const out = new Map<number, PartTotals[]>();
  for (const s of sums) {
    out.set(s.instructor_id, [
      ...(out.get(s.instructor_id) ?? []),
      { part: s.part, forms: s.forms, sum: s.score_sum, answers: s.answers },
    ]);
  }
  return out;
}
