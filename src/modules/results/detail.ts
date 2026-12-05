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

export type ClassRow = ClassInfo & { result: Result | null };

export type InstructorDetail = {
  person: ResultPerson;
  /** Null when the instructor has no counted forms. */
  result: Result | null;
  classes: ClassRow[];
  items: ReturnType<typeof itemMeansFromTotals>;
  /** Submitted ÷ due over all their classes. */
  rate: { submitted: number; due: number };
  /** Unnamed, in the random order the database gave. */
  comments: string[];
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
    .map((c) => {
      const sums = input.classSums.filter((s) => s.classId === c.classId);
      return { ...c, result: sums.length ? resultFromTotals(sums) : null };
    })
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode, "en") || a.section.localeCompare(b.section, "en"));
  const pooled = poolTotals(input.classSums);
  return {
    person: input.person,
    result: pooled.length ? resultFromTotals(pooled) : null,
    classes,
    items: itemMeansFromTotals(input.itemSums),
    rate: {
      submitted: input.classes.reduce((n, c) => n + c.submitted, 0),
      due: input.classes.reduce((n, c) => n + c.due, 0),
    },
    comments: [...input.comments],
  };
}
