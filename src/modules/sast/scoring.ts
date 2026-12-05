import { ITEMS, SCALE, type VdCode } from "./instrument";

/**
 * SAST scoring, as on the SAO's Consolidated Report (docs/SPEC.md > Scoring). Pure functions, no database.
 *
 * Means are whole numbers in hundredths (4.86 -> 486) so rounding never drifts the way floating-point
 * averages can: 4.195 really is 4.195 here, and rounds half up to 4.20.
 * Don't change a cut-off or rounding rule without updating scoring.test.ts and docs/SPEC.md.
 */

/** A mean in hundredths, 100..500. */
export type Hundredths = number;

/** One part's raw totals over all counted forms. */
export type PartSums = { sum: number; answers: number };

/** a / b rounded half up, for non-negative whole numbers. */
const roundHalfUp = (a: number, b: number) => Math.floor((2 * a + b) / (2 * b));
/** a / b rounded up, for non-negative whole numbers. */
const roundUp = (a: number, b: number) => Math.floor((a + b - 1) / b);

/** A part's mean: sum of its scores / number of answers, rounded half up to 2 decimals. */
export function partMean({ sum, answers }: PartSums): Hundredths {
  if (!Number.isInteger(sum) || !Number.isInteger(answers) || answers <= 0 || sum < 0) {
    throw new Error(`a part mean needs whole-number totals and at least one answer (got ${sum}/${answers})`);
  }
  return roundHalfUp(sum * 100, answers);
}

/**
 * The overall mean: the three part means AS SHOWN, averaged, then rounded UP to 2 decimals
 * (4.7033 -> 4.71). This copies the SAO's own Excel report; still to confirm with them (docs/SPEC.md).
 */
export function overallMean(partMeans: readonly Hundredths[]): Hundredths {
  if (partMeans.length !== 3) throw new Error(`the overall mean needs the 3 part means (got ${partMeans.length})`);
  return roundUp(
    partMeans.reduce((n, m) => n + m, 0),
    3,
  );
}

/** Lower bound of each verbal description, in hundredths. F and U boundaries are assumed (docs/SPEC.md). */
const CUTOFFS: readonly [Hundredths, VdCode][] = [
  [420, "O"],
  [340, "VS"],
  [260, "S"],
  [180, "F"],
  [100, "U"],
];

/** The verbal description of a shown mean: O >= 4.20, VS >= 3.40, S >= 2.60, F >= 1.80, else U. */
export function verbal(mean: Hundredths): VdCode {
  if (!Number.isInteger(mean) || mean < 100 || mean > 500) throw new Error(`mean out of range: ${mean}`);
  return CUTOFFS.find(([min]) => mean >= min)![1];
}

/** Overall S or lower: highlighted yellow on the report, for follow-up. */
export const isFlagged = (mean: Hundredths) => mean < 340;

/** The words for a code, e.g. "VS" -> "Very Satisfactory". */
export const vdLabel = (code: VdCode) => SCALE.find((s) => s.code === code)!.label;

/** One student's form: item number -> score. */
export type Form = Record<number, number>;

/** Throws unless the form has exactly items 1-30, each a whole number 1-5. */
export function validateForm(form: Form): void {
  for (const { no } of ITEMS) {
    const s = form[no];
    if (s === undefined) throw new Error(`item ${no} is not answered`);
    if (!Number.isInteger(s) || s < 1 || s > 5) throw new Error(`item ${no} has an invalid score: ${s}`);
  }
  const extra = Object.keys(form)
    .map(Number)
    .find((n) => !ITEMS.some((i) => i.no === n));
  if (extra !== undefined) throw new Error(`item ${extra} is not on the questionnaire`);
}

/** 486 -> "4.86", as printed. */
export const showMean = (mean: Hundredths) => (mean / 100).toFixed(2);

export type PersonName = { last_name: string; first_name: string; middle_initial: string | null };

/** "DELA CRUZ, JUAN A.", as the SAO's report lists instructors. */
export const reportName = ({ last_name, first_name, middle_initial }: PersonName) => {
  const mi = middle_initial?.trim().replace(/\.$/, "");
  return `${last_name.trim()}, ${first_name.trim()}${mi ? ` ${mi}.` : ""}`.toUpperCase();
};
