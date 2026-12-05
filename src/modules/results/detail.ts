import {
  type ItemTotals,
  type PartTotals,
  type Result,
  itemMeansFromTotals,
  resultFromTotals,
} from "@/modules/sast/aggregate";
import type { ResultPerson } from "./table";

/**
 * An instructor's page and PDF: their pooled result, each class's result, the 30 item means and the response
 * rate. Pure functions over database sums; the means come from src/modules/sast.
 */

export type ClassInfo = {
  classId: number;
  courseCode: string;
  subjectTitle: string;
  section: string;
  /** Students who should rate the class ("not my class" left out). */
  due: number;
  submitted: number;
};

export type ClassSum = PartTotals & { classId: number };

/**
 * Fewer counted forms than this and the detail is hidden: item means, comments, a class's means. With one form,
 * item means are that student's answers, and Records shows who submitted the class (docs/DECISIONS.md 70).
 */
export const MIN_FORMS_FOR_DETAIL = 3;

export type ClassRow = ClassInfo & {
  /** Counted forms (submitted, not voided). */
  forms: number;
  /** Null with no forms, or when hidden. */
  result: Result | null;
  /** 1 or 2 forms: means not shown, so no student can be picked out. */
  hidden: boolean;
};

export type InstructorDetail = {
  person: ResultPerson;
  /** Null when the instructor has no counted forms. */
  result: Result | null;
  classes: ClassRow[];
  /** Empty when there are no forms or too few (detailHidden). */
  items: ReturnType<typeof itemMeansFromTotals>;
  /** Submitted ÷ due over all their classes. */
  rate: { submitted: number; due: number };
  /** Unnamed, in the random order the database gave. Empty when detailHidden. */
  comments: string[];
  /** Some forms, but fewer than MIN_FORMS_FOR_DETAIL: item means and comments are held back. */
  detailHidden: boolean;
};

/** Rows as period_instructor_classes, period_class_sums, period_item_sums and period_instructor_comments give them. */
export type DetailDb = {
  classes: {
    class_id: number;
    course_code: string;
    subject_title: string;
    section: string;
    due: number;
    submitted: number;
  }[];
  classSums: { class_id: number; part: 1 | 2 | 3; forms: number; score_sum: number; answers: number }[];
  itemSums: { item_no: number; forms: number; score_sum: number }[];
  comments: { body: string }[];
};

export const detailFromDb = (person: ResultPerson, d: DetailDb): InstructorDetail =>
  instructorDetail({
    person,
    classes: d.classes.map((c) => ({
      classId: c.class_id,
      courseCode: c.course_code,
      subjectTitle: c.subject_title,
      section: c.section,
      due: c.due,
      submitted: c.submitted,
    })),
    classSums: d.classSums.map((s) => ({
      classId: s.class_id,
      part: s.part,
      forms: s.forms,
      sum: s.score_sum,
      answers: s.answers,
    })),
    itemSums: d.itemSums.map((s) => ({ no: s.item_no, forms: s.forms, sum: s.score_sum })),
    comments: d.comments.map((c) => c.body),
  });

/** Each part's totals added over the classes: the instructor's pooled totals. */
export function poolTotals(sums: readonly PartTotals[]): PartTotals[] {
  const parts = new Map<1 | 2 | 3, PartTotals>();
  for (const s of sums) {
    const t = parts.get(s.part) ?? { part: s.part, forms: 0, sum: 0, answers: 0 };
    parts.set(s.part, { part: s.part, forms: t.forms + s.forms, sum: t.sum + s.sum, answers: t.answers + s.answers });
  }
  return [...parts.values()].sort((a, b) => a.part - b.part);
}

export function instructorDetail(input: {
  person: ResultPerson;
  classes: readonly ClassInfo[];
  classSums: readonly ClassSum[];
  itemSums: readonly ItemTotals[];
  comments: readonly string[];
}): InstructorDetail {
  const classes = input.classes
    .map((c): ClassRow => {
      const sums = input.classSums.filter((s) => s.classId === c.classId);
      const forms = sums[0]?.forms ?? 0;
      const hidden = forms > 0 && forms < MIN_FORMS_FOR_DETAIL;
      return { ...c, forms, hidden, result: forms > 0 && !hidden ? resultFromTotals(sums) : null };
    })
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode, "en") || a.section.localeCompare(b.section, "en"));
  const pooled = poolTotals(input.classSums);
  const result = pooled.length ? resultFromTotals(pooled) : null;
  const detailHidden = !!result && result.forms < MIN_FORMS_FOR_DETAIL;
  return {
    person: input.person,
    result,
    classes,
    items: detailHidden ? [] : itemMeansFromTotals(input.itemSums),
    rate: {
      submitted: input.classes.reduce((n, c) => n + c.submitted, 0),
      due: input.classes.reduce((n, c) => n + c.due, 0),
    },
    comments: detailHidden ? [] : [...input.comments],
    detailHidden,
  };
}
