import { formatDateTime } from "@/lib/format";

/**
 * What the public landing page says about the evaluation, in the same words as My Forms. Dates and the semester
 * only: no counts, no names. Pure, so every state is tested without a database.
 */

export type LandingPeriod = { label: string; opensAt: string | null; closesAt: string | null; started: boolean };

export type PeriodView = {
  state: "open" | "soon" | "closed" | "unknown";
  /** The small status chip, also shown above the headline. */
  status: string;
  title: string;
  detail: string;
  /** The FAQ's answer to "When is the deadline?". */
  deadline: string;
};

/** null = no open period; undefined = it couldn't be read (the database is down or not set up). */
export function periodView(period: LandingPeriod | null | undefined, now = new Date()): PeriodView {
  if (period === undefined)
    return {
      state: "unknown",
      status: "Faculty evaluation",
      title: "Is an evaluation open?",
      detail: "Sign in to see your forms and when they close.",
      deadline: "Sign in and open My Forms: the closing date and time are at the top.",
    };

  // The nightly job closes a period a little after its closing time, so check the clock too.
  if (!period || (period.closesAt && new Date(period.closesAt) <= now))
    return {
      state: "closed",
      status: "Evaluation closed",
      title: "No evaluation is open right now",
      detail: "The SAO will announce when you can rate your instructors.",
      deadline:
        "No evaluation is open right now. The SAO will announce the next one, and the closing date will show here.",
    };

  if (!period.started && period.opensAt)
    return {
      state: "soon",
      status: "Evaluation opens soon",
      title: period.label,
      detail: `Opens on ${formatDateTime(period.opensAt)}.`,
      deadline: period.closesAt
        ? `You can rate from ${formatDateTime(period.opensAt)} until ${formatDateTime(period.closesAt)}, Philippine time.`
        : `You can start rating on ${formatDateTime(period.opensAt)}, Philippine time. The SAO hasn't set a closing date yet.`,
    };

  return {
    state: "open",
    status: "Evaluation open",
    title: period.label,
    detail: period.closesAt
      ? `Closes on ${formatDateTime(period.closesAt)}.`
      : "Open now. The SAO will announce when it closes.",
    deadline: period.closesAt
      ? `Submit all your forms by ${formatDateTime(period.closesAt)}, Philippine time. Forms not submitted by then don't count.`
      : "The SAO hasn't set a closing date yet. Submit your forms early so you don't miss it.",
  };
}
