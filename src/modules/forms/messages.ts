/**
 * The database's refusals on the student side, in words a student can act on. `final` means retrying won't
 * help (the form is closed or already sent), so the autosave queue stops instead of retrying.
 */
export type Refusal = { error: string; final: boolean };

/**
 * A rating save found no session. Final, so the form stops instead of retrying, but the phone keeps its drafts
 * and sends them after the student signs in again (docs/SPEC.md > Offline-safe answers, 7).
 */
export const SIGNED_OUT = {
  ok: false,
  error:
    "You were signed out (2 hours without activity, or you logged out elsewhere). Sign in again: your answers are kept.",
  final: true,
} as const;

export const isSignedOut = (error: string) => error === SIGNED_OUT.error;

export function studentRefusal(message: string): Refusal {
  const m = message.toLowerCase();
  if (m.includes("already submitted")) return { error: "You already submitted this form.", final: true };
  if (m.includes("not open for rating") || m.includes("period is not open")) {
    return { error: "This form is closed: the evaluation period has ended, or the class was removed.", final: true };
  }
  if (/\d+ of 30/.test(m)) return { error: "Answer all 30 statements before submitting.", final: false };
  return { error: "Couldn't save. Check your connection; LEAF will keep trying.", final: false };
}
