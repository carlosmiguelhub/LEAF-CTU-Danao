/** How a semester is named on screen and in reports: "First Semester, SY 2026-2027". */

export type Term = "1st" | "2nd" | "summer";

const TERM_NAME: Record<Term, string> = { "1st": "First Semester", "2nd": "Second Semester", summer: "Summer" };

export const semesterLabel = (term: Term, academicYear: string) => `${TERM_NAME[term]}, SY ${academicYear}`;

export type PeriodStatus = "draft" | "open" | "closed" | "cancelled";

export type PeriodSummary = { status: PeriodStatus; term: Term; academicYear: string; isCurrent: boolean };

/**
 * The period the sidebar pill shows: the open one if any (only one can be open), otherwise the current
 * semester's period. Cancelled periods never show.
 */
export function pickActivePeriod(periods: readonly PeriodSummary[]): PeriodSummary | null {
  const live = periods.filter((p) => p.status !== "cancelled");
  return live.find((p) => p.status === "open") ?? live.find((p) => p.isCurrent) ?? null;
}
