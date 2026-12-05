/**
 * The dashboard's one next step for the semester when nothing is being monitored (docs/SPEC.md > SAO screens):
 * import, create a period, open the draft, or see results.
 */
export type NextStep = "import" | "create_period" | "open_period" | "results";

export function nextStep(s: {
  /** The current semester's period, if any (cancelled ones don't count). */
  period: "draft" | "open" | "closed" | null;
  classesThisSemester: number;
}): NextStep | null {
  if (s.period === "open") return null;
  if (s.period === "draft") return "open_period";
  if (s.period === "closed") return "results";
  return s.classesThisSemester === 0 ? "import" : "create_period";
}

export const NEXT_STEP: Record<NextStep, { title: string; text: string; href: string; action: string }> = {
  import: {
    title: "Import this semester's records",
    text: "Instructors and subjects, then classes, students and enrolments, from the registrar's workbooks.",
    href: "/admin/imports",
    action: "Go to Imports",
  },
  create_period: {
    title: "Create the evaluation period",
    text: "Records are in. Choose the colleges and dates, check how many classes will be rated, then open it.",
    href: "/admin/periods",
    action: "Go to Evaluation Periods",
  },
  open_period: {
    title: "Open the evaluation period",
    text: "A draft period is ready. Opening it lets students rate their instructors.",
    href: "/admin/periods",
    action: "Go to Evaluation Periods",
  },
  results: {
    title: "See this semester's results",
    text: "The period is closed. Check the results, then send each college its report.",
    href: "/admin/results",
    action: "Go to Results",
  },
};
