import type { FormStatus } from "@/components/student/StatusChip";
import { reportName } from "@/modules/sast/scoring";

/** One class on My forms. */
export type FormCard = {
  classId: number;
  courseCode: string;
  title: string;
  instructor: string;
  section: string;
  status: FormStatus;
  answered: number;
};

export type DbFormRow = {
  class_id: number;
  course_code: string;
  title: string;
  instructor_last: string;
  instructor_first: string;
  instructor_mi: string | null;
  section: string;
  status: FormStatus;
  answered: number;
};

export const toCard = (r: DbFormRow): FormCard => ({
  classId: r.class_id,
  courseCode: r.course_code,
  title: r.title,
  instructor: reportName({
    last_name: r.instructor_last,
    first_name: r.instructor_first,
    middle_initial: r.instructor_mi,
  }),
  section: r.section,
  status: r.status,
  answered: r.answered,
});

/** Cards grouped by instructor, in the order given (the database sorts by instructor). "Not my class" left out. */
export function byInstructor(cards: readonly FormCard[]): { instructor: string; cards: FormCard[] }[] {
  const groups = new Map<string, FormCard[]>();
  for (const c of cards) {
    if (c.status === "not_mine") continue;
    groups.set(c.instructor, [...(groups.get(c.instructor) ?? []), c]);
  }
  return [...groups].map(([instructor, list]) => ({ instructor, cards: list }));
}

/** About 3 minutes a form: 30 taps and a quick review. */
export const MINUTES_PER_FORM = 3;

export type Progress = {
  done: number;
  total: number;
  /** Estimated minutes for the forms left. */
  minutesLeft: number;
  /** Where Continue goes: an unfinished started form first, then the first not started. Null when all done. */
  next: FormCard | null;
};

/** "3 of 5 forms done". Classes marked "not my class" don't count. */
export function progress(cards: readonly FormCard[]): Progress {
  const mine = cards.filter((c) => c.status !== "not_mine");
  const done = mine.filter((c) => c.status === "done").length;
  const next = mine.find((c) => c.status === "in_progress") ?? mine.find((c) => c.status === "not_started") ?? null;
  return { done, total: mine.length, minutesLeft: (mine.length - done) * MINUTES_PER_FORM, next };
}
