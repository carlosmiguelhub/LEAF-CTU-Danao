import { ITEMS, PARTS, partOf, type VdCode } from "./instrument";
import {
  type Form,
  type Hundredths,
  type PartSums,
  type PersonName,
  isFlagged,
  overallMean,
  partMean,
  reportName,
  validateForm,
  verbal,
} from "./scoring";

export type { Form } from "./scoring";

/**
 * Results per class, per instructor (forms pooled across their classes) and per college.
 * Pure functions over counted forms: the caller passes only submitted, non-voided forms from a closed
 * period (or an open one, for the clearly marked provisional view). No maths belongs in components.
 */

export type Scored = { mean: Hundredths; vd: VdCode };

export type Result = {
  forms: number;
  parts: (Scored & { part: 1 | 2 | 3; roman: string; title: string })[];
  overall: Scored;
  /** Overall S or lower. */
  flagged: boolean;
};

/** Each part's sum and answer count over the forms. Every form must be complete. */
export function partSums(forms: readonly Form[]): (PartSums & { part: 1 | 2 | 3 })[] {
  forms.forEach(validateForm);
  return PARTS.map((p) => {
    let sum = 0;
    for (const f of forms) for (const item of p.items) sum += f[item.no]!;
    return { part: p.no, sum, answers: forms.length * p.items.length };
  });
}

function score(forms: readonly Form[]): Result {
  if (forms.length === 0) throw new Error("no counted forms");
  const sums = partSums(forms);
  const parts = PARTS.map((p, i) => {
    const mean = partMean(sums[i]!);
    return { part: p.no, roman: p.roman, title: p.title, mean, vd: verbal(mean) };
  });
  const mean = overallMean(parts.map((p) => p.mean));
  return { forms: forms.length, parts, overall: { mean, vd: verbal(mean) }, flagged: isFlagged(mean) };
}

/** One class's result. */
export const classResult = (forms: readonly Form[]): Result => score(forms);

export type ClassForms = { classId: number; label: string; forms: readonly Form[] };

export type InstructorResult = Result & { classes: (Result & { classId: number; label: string })[] };

/**
 * An instructor's result: every counted form across their classes pooled together (docs/SPEC.md), so a big
 * class weighs more than a small one. Plus a per-class breakdown for the instructor page.
 */
export function instructorResult(classes: readonly ClassForms[]): InstructorResult {
  const pooled = score(classes.flatMap((c) => c.forms));
  return {
    ...pooled,
    classes: classes
      .filter((c) => c.forms.length > 0)
      .map((c) => ({ classId: c.classId, label: c.label, ...score(c.forms) })),
  };
}

/** Each item's mean over the forms, half up like a part mean, for spotting one weak statement. */
export function itemMeans(
  forms: readonly Form[],
): { no: number; text: string; part: 1 | 2 | 3; mean: Hundredths; vd: VdCode }[] {
  forms.forEach(validateForm);
  if (forms.length === 0) return [];
  return ITEMS.map((item) => {
    const mean = partMean({ sum: forms.reduce((n, f) => n + f[item.no]!, 0), answers: forms.length });
    return { no: item.no, text: item.text, part: partOf(item.no).no, mean, vd: verbal(mean) };
  });
}

export type InstructorForms = { instructorId: number; name: PersonName; classes: readonly ClassForms[] };

export type ReportRow = Result & { no: number; instructorId: number; name: string };

/**
 * The per-college consolidated report: one row per instructor, alphabetical by report name, numbered from 1.
 * Instructors with no counted forms are not listed (docs/SPEC.md > Consolidated report).
 */
export function collegeReport(instructors: readonly InstructorForms[]): ReportRow[] {
  return instructors
    .filter((i) => i.classes.some((c) => c.forms.length > 0))
    .map((i) => ({
      instructorId: i.instructorId,
      name: reportName(i.name),
      ...score(i.classes.flatMap((c) => c.forms)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"))
    .map((row, i) => ({ no: i + 1, ...row }));
}

/** One part's totals over an instructor's counted forms, as period_instructor_sums returns them. */
export type PartTotals = { part: 1 | 2 | 3; forms: number; sum: number; answers: number };

/**
 * A result from part totals the database added up, for screens that only need the means (dashboard, results
 * table) and shouldn't fetch every answer. Same rounding as from the forms: a part mean is sum ÷ answers.
 * Every part must be present with the same number of forms, as complete submitted forms guarantee.
 */
export function resultFromTotals(totals: readonly PartTotals[]): Result {
  const byPart = PARTS.map((p) => totals.find((t) => t.part === p.no));
  if (byPart.some((t) => !t)) throw new Error("every part needs its totals");
  const forms = byPart[0]!.forms;
  for (const t of byPart) {
    if (t!.forms !== forms || t!.answers !== forms * PARTS[t!.part - 1]!.items.length) {
      throw new Error(`part ${t!.part}: totals don't match ${forms} complete forms`);
    }
  }
  if (forms === 0) throw new Error("no counted forms");
  const parts = PARTS.map((p, i) => {
    const mean = partMean({ sum: byPart[i]!.sum, answers: byPart[i]!.answers });
    return { part: p.no, roman: p.roman, title: p.title, mean, vd: verbal(mean) };
  });
  const mean = overallMean(parts.map((p) => p.mean));
  return { forms, parts, overall: { mean, vd: verbal(mean) }, flagged: isFlagged(mean) };
}

/** One item's total over an instructor's counted forms, as period_item_sums returns it. */
export type ItemTotals = { no: number; forms: number; sum: number };

/** The 30 item means from item totals: same rounding as itemMeans() over the forms themselves. */
export function itemMeansFromTotals(totals: readonly ItemTotals[]): ReturnType<typeof itemMeans> {
  if (totals.length === 0) return [];
  return ITEMS.map((item) => {
    const t = totals.find((x) => x.no === item.no);
    if (!t || t.forms === 0) throw new Error(`item ${item.no} has no answers`);
    const mean = partMean({ sum: t.sum, answers: t.forms });
    return { no: item.no, text: item.text, part: partOf(item.no).no, mean, vd: verbal(mean) };
  });
}
