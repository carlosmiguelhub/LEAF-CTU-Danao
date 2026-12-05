import { courseKey, nameKey } from "./cells";

/**
 * "Same one?" questions (docs/SPEC.md > Imports): when an imported instructor or subject closely matches an
 * existing record without being identical, the SAO decides whether it is the same one. Exact matches
 * (ignoring case and spacing) are simply updated; nothing close at all is simply created.
 */

/** Jaro-Winkler similarity, 0..1. Good for short names with typos and swapped letters. */
export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const window = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aHit = new Array<boolean>(a.length).fill(false);
  const bHit = new Array<boolean>(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = Math.max(0, i - window); j < Math.min(b.length, i + window + 1); j++) {
      if (bHit[j] || a[i] !== b[j]) continue;
      aHit[i] = bHit[j] = true;
      matches++;
      break;
    }
  }
  if (!matches) return 0;
  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aHit[i]) continue;
    while (!bHit[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }
  const m = matches;
  const jaro = (m / a.length + m / b.length + (m - transpositions / 2) / m) / 3;
  let prefix = 0;
  while (prefix < 4 && a[prefix] === b[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}

/** Letters only, lower case: "Dela Cruz" and "Delacruz" and "DELA-CRUZ" compare equal-ish. */
const squash = (s: string) => nameKey(s).replace(/[^a-zñ]/g, "");

export const INSTRUCTOR_THRESHOLD = 0.92;

export type ExistingInstructor = { id: number; collegeId: number; lastName: string; firstName: string; label: string };
export type IncomingInstructor = { collegeId: number; lastName: string; firstName: string };

export type Match =
  { kind: "exact"; id: number } | { kind: "ask"; candidates: { id: number; label: string }[] } | { kind: "new" };

/**
 * exact: same college and same last + first name (case and spacing ignored).
 * ask: a near spelling in the same college, or the exact name in another college (moved college?).
 */
export function matchInstructor(row: IncomingInstructor, existing: readonly ExistingInstructor[]): Match {
  const last = nameKey(row.lastName);
  const first = nameKey(row.firstName);
  const exact = existing.find(
    (e) => e.collegeId === row.collegeId && nameKey(e.lastName) === last && nameKey(e.firstName) === first,
  );
  if (exact) return { kind: "exact", id: exact.id };

  const full = `${squash(row.lastName)} ${squash(row.firstName)}`;
  const scored = existing
    .map((e) => ({ e, score: jaroWinkler(full, `${squash(e.lastName)} ${squash(e.firstName)}`) }))
    .filter(({ e, score }) => score >= INSTRUCTOR_THRESHOLD && (e.collegeId === row.collegeId || score === 1))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return scored.length
    ? { kind: "ask", candidates: scored.map(({ e }) => ({ id: e.id, label: e.label })) }
    : { kind: "new" };
}

export type ExistingSubject = { id: number; collegeId: number; courseCode: string; title: string; label: string };
export type IncomingSubject = { collegeId: number; courseCode: string; title: string };

/**
 * exact: same college and course code, ignoring spaces and dashes ("IT314" = "IT 314").
 * ask: same college and the same title under a different code (renumbered?).
 * Near codes like IT 314 / IT 315 are different subjects, so they are never asked about.
 */
export function matchSubject(row: IncomingSubject, existing: readonly ExistingSubject[]): Match {
  const key = courseKey(row.courseCode);
  const exact = existing.find((e) => e.collegeId === row.collegeId && courseKey(e.courseCode) === key);
  if (exact) return { kind: "exact", id: exact.id };
  const title = squash(row.title);
  const same = existing.filter((e) => e.collegeId === row.collegeId && squash(e.title) === title).slice(0, 3);
  return same.length ? { kind: "ask", candidates: same.map((e) => ({ id: e.id, label: e.label })) } : { kind: "new" };
}
