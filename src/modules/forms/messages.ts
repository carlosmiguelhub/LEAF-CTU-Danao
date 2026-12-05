/**
 * The database's refusals on the student side, in words a student can act on. `final` means retrying won't
 * help (the form is closed or already sent), so the autosave queue stops instead of retrying.
 */
export type Refusal = { error: string; final: boolean };

export function studentRefusal(message: string): Refusal {
  const m = message.toLowerCase();
  if (m.includes("already submitted")) return { error: "You already submitted this form.", final: true };
  if (m.includes("not open for rating") || m.includes("period is not open")) {
    return { error: "This form is closed: the evaluation period has ended, or the class was removed.", final: true };
  }
  if (/\d+ of 30/.test(m)) return { error: "Answer all 30 statements before submitting.", final: false };
  return { error: "Couldn't save. Check your connection; LEAF will keep trying.", final: false };
}
