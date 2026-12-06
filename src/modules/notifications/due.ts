import { type NoticeKind, daysBetween } from "./messages";

/** One student's forms in a period (summed over their sections; "not my class" already left out). */
export type StudentForms = { studentId: number; total: number; submitted: number };

export type PeriodTiming = {
  /** The period has started: open, and its start date (if any) has passed. */
  started: boolean;
  closesAt: string | null;
};

/**
 * The scheduled notices due now (the 8 AM job): who gets which. Only students with forms left; the database's
 * unique key keeps each one to once per period, so running twice sends nothing new.
 * - open: as soon as the period has started.
 * - two_days: two Manila days before the closing day.
 * - last_day: on the closing day (if it closes later that day).
 */
export function dueNotices(
  now: Date,
  period: PeriodTiming,
  students: readonly StudentForms[],
): { studentId: number; kind: NoticeKind; left: number; total: number }[] {
  if (!period.started) return [];
  const kinds: NoticeKind[] = ["open"];
  if (period.closesAt) {
    const closes = new Date(period.closesAt);
    if (closes <= now) return [];
    const days = daysBetween(now, closes);
    if (days === 2) kinds.push("two_days");
    if (days === 0) kinds.push("last_day");
  }
  const out: { studentId: number; kind: NoticeKind; left: number; total: number }[] = [];
  for (const s of withFormsLeft(students)) {
    for (const kind of kinds) out.push({ studentId: s.studentId, kind, left: s.left, total: s.total });
  }
  return out;
}

/** Students with at least one form left, with how many. */
export function withFormsLeft(students: readonly StudentForms[]): { studentId: number; left: number; total: number }[] {
  return students
    .filter((s) => s.total > 0 && s.submitted < s.total)
    .map((s) => ({ studentId: s.studentId, left: s.total - s.submitted, total: s.total }));
}

/** Progress rows come one per student and section (progressRows): add up each student's. */
export function sumByStudent(rows: readonly { studentId: number; due: number; submitted: number }[]): StudentForms[] {
  const by = new Map<number, StudentForms>();
  for (const r of rows) {
    const s = by.get(r.studentId) ?? { studentId: r.studentId, total: 0, submitted: 0 };
    s.total += r.due;
    s.submitted += r.submitted;
    by.set(r.studentId, s);
  }
  return [...by.values()];
}

/** The SAO's "Send a reminder" is allowed once every 6 hours per period. */
export const REMIND_EVERY_HOURS = 6;

/** When the next manual reminder may go, or null if one may go now. */
export function nextReminderAt(lastSentAt: string | null, now: Date): Date | null {
  if (!lastSentAt) return null;
  const next = new Date(new Date(lastSentAt).getTime() + REMIND_EVERY_HOURS * 3_600_000);
  return next > now ? next : null;
}
