import type { Score } from "@/modules/sast/instrument";

/**
 * Offline-safe answers (docs/SPEC.md > Offline-safe answers). A draft holds the changes to one form that the
 * server hasn't confirmed yet: every tap lands here first, and leaves once its save succeeds. The server stays
 * the source of truth; a draft only fills in what it hasn't heard. Pure functions; the IndexedDB wrapper is
 * draft-store.ts.
 */

/** Whose form, in which period: the draft key is student + period + class. */
export type DraftRef = { student: number; period: number; classId: number };

export type Draft = DraftRef & {
  key: string;
  answers: Record<number, Score>;
  /** Present only while the comment has an unsaved change. */
  comment?: string;
  updatedAt: number;
};

export type Change = { kind: "answer"; item: number; score: Score } | { kind: "comment"; text: string };

export const draftKey = (r: DraftRef) => `${r.student}:${r.period}:${r.classId}`;

const empty = (r: DraftRef, now: number): Draft => ({
  key: draftKey(r),
  student: r.student,
  period: r.period,
  classId: r.classId,
  answers: {},
  updatedAt: now,
});

/** The draft after a tap or a comment edit. */
export function withChange(d: Draft | undefined, r: DraftRef, c: Change, now: number): Draft {
  const base = d ?? empty(r, now);
  return c.kind === "answer"
    ? { ...base, answers: { ...base.answers, [c.item]: c.score }, updatedAt: now }
    : { ...base, comment: c.text, updatedAt: now };
}

/**
 * The draft after the server confirmed a change, or null when nothing is left to send. A newer value that
 * arrived while the save was in flight stays.
 */
export function afterSaved(d: Draft | undefined, c: Change): Draft | null {
  if (!d) return null;
  const next: Draft = { ...d, answers: { ...d.answers } };
  if (c.kind === "answer" && next.answers[c.item] === c.score) delete next.answers[c.item];
  if (c.kind === "comment" && next.comment === c.text) delete next.comment;
  return isEmpty(next) ? null : next;
}

export const isEmpty = (d: Draft) => Object.keys(d.answers).length === 0 && d.comment === undefined;

/** The changes a draft still has to send, answers in item order, then the comment. */
export function pendingChanges(d: Draft | undefined): Change[] {
  if (!d) return [];
  const out: Change[] = Object.entries(d.answers)
    .map(([item, score]) => ({ kind: "answer" as const, item: Number(item), score }))
    .sort((a, b) => a.item - b.item);
  if (d.comment !== undefined) out.push({ kind: "comment", text: d.comment });
  return out;
}

/** Reopening a form: the server's copy, with this phone's unsent changes on top. */
export function mergeDraft(
  server: { answers: Record<number, Score>; comment: string },
  d: Draft | undefined,
): { answers: Record<number, Score>; comment: string; pending: Change[] } {
  return {
    answers: { ...server.answers, ...(d?.answers ?? {}) },
    comment: d?.comment ?? server.comment,
    pending: pendingChanges(d),
  };
}
