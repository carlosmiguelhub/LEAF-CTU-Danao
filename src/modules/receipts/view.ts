import { type Term, semesterLabel } from "@/modules/periods/label";
import { reportName } from "@/modules/sast/scoring";

/** What student_receipt() returns (supabase/migrations/20261206000013_student_receipt.sql). */
export type ReceiptRaw = {
  period_id: number;
  period_status: "open" | "closed";
  academic_year: string;
  term: Term;
  classes: {
    class_id: number;
    course_code: string;
    title: string;
    section: string;
    last_name: string;
    first_name: string;
    middle_initial: string | null;
    status: "not_started" | "in_progress" | "done" | "not_mine";
    response_id: string | null;
    submitted_at: string | null;
  }[];
};

export type ReceiptLine = {
  classId: number;
  courseCode: string;
  title: string;
  section: string;
  instructor: string;
  status: ReceiptRaw["classes"][number]["status"];
  submittedAt: string | null;
};

export type ReceiptView = {
  periodId: number;
  periodLabel: string;
  periodOpen: boolean;
  lines: ReceiptLine[];
  /** Forms submitted, out of the classes that count ("not my class" doesn't). */
  done: number;
  total: number;
  /** Every form that counts is submitted: the only case with a receipt, a code, Print and PDF. */
  complete: boolean;
  /** The submitted responses, for the code. Never sent to the browser. */
  responseIds: string[];
};

export function receiptView(raw: ReceiptRaw): ReceiptView {
  const lines: ReceiptLine[] = raw.classes.map((c) => ({
    classId: c.class_id,
    courseCode: c.course_code,
    title: c.title,
    section: c.section,
    instructor: reportName(c),
    status: c.status,
    submittedAt: c.status === "done" ? c.submitted_at : null,
  }));
  const counted = lines.filter((l) => l.status !== "not_mine");
  const done = counted.filter((l) => l.status === "done").length;
  return {
    periodId: raw.period_id,
    periodLabel: semesterLabel(raw.term, raw.academic_year),
    periodOpen: raw.period_status === "open",
    lines,
    done,
    total: counted.length,
    complete: counted.length > 0 && done === counted.length,
    responseIds: raw.classes.flatMap((c) => (c.status === "done" && c.response_id ? [c.response_id] : [])),
  };
}

/** The forms still to do, in list order: the receipt page's checklist. */
export const remaining = (v: ReceiptView) => v.lines.filter((l) => l.status === "not_started" || l.status === "in_progress");
