import { MINUTES_PER_FORM } from "@/modules/forms/summary";

/**
 * What students are told (docs/plans/notifications.md). The same text shows in the bell list and on the phone's
 * lock screen, so it never names an instructor, a subject or a score: counts and dates only.
 */

export type NoticeKind = "open" | "two_days" | "last_day" | "receipt" | "sao_reminder";

/** Kinds that also go to phones. The receipt note is for the bell only: the student is in the app already. */
export const PUSHED_KINDS: readonly NoticeKind[] = ["open", "two_days", "last_day", "sao_reminder"];

export type Notice = { kind: NoticeKind; title: string; body: string; link: "/forms" | "/receipt" };

const TZ = "Asia/Manila";
const dayFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

const forms = (n: number) => `${n} ${n === 1 ? "form" : "forms"}`;
const instructors = (n: number) => `${n} ${n === 1 ? "instructor" : "instructors"}`;

/** The text of one notice. `left` = forms still to submit, `total` = forms that count. */
export function notice(kind: NoticeKind, c: { left: number; total: number; closesAt: string | null }): Notice {
  const by = c.closesAt ? ` by ${dayFmt.format(new Date(c.closesAt))}` : "";
  switch (kind) {
    case "open":
      return {
        kind,
        title: "Faculty evaluation is open",
        body: `Rate your ${instructors(c.total)}${by}. It takes about ${c.left * MINUTES_PER_FORM} minutes.`,
        link: "/forms",
      };
    case "two_days":
      return {
        kind,
        title: "2 days left to rate",
        body: `You have ${forms(c.left)} left. It takes about ${c.left * MINUTES_PER_FORM} minutes.`,
        link: "/forms",
      };
    case "last_day":
      return {
        kind,
        title: "Last day to rate your instructors",
        body: `${forms(c.left)} left. The evaluation closes${
          c.closesAt ? ` today at ${timeFmt.format(new Date(c.closesAt))}` : " today"
        }.`,
        link: "/forms",
      };
    case "receipt":
      return {
        kind,
        title: "Your receipt is ready",
        body: "Every form is submitted. Show your receipt at the SAO if they ask.",
        link: "/receipt",
      };
    case "sao_reminder":
      return {
        kind,
        title: "Reminder from the SAO",
        body: `You have ${forms(c.left)} left to rate${by}.`,
        link: "/forms",
      };
  }
}

/** The calendar day in Manila, as YYYY-MM-DD. */
export const manilaDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Whole Manila calendar days from `now` to `then` (0 = the same day). */
export function daysBetween(now: Date, then: Date): number {
  const a = Date.parse(`${manilaDay(now)}T00:00:00Z`);
  const b = Date.parse(`${manilaDay(then)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** 8 AM to 8 PM in Manila: when a push may wake a phone. Outside it, notices wait for the morning job. */
export function isDaytime(now: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(now),
  );
  return hour >= 8 && hour < 20;
}
