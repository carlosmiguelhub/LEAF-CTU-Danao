import type { IconName } from "@/components/ui/icon-names";
import { MINUTES_PER_FORM } from "@/modules/forms/summary";
import type { FormCard } from "@/modules/forms/summary";
import { SCALE } from "@/modules/sast/instrument";

/**
 * The landing page's words (docs/plans/landing-page.md). They are the words students meet again inside LEAF:
 * My Forms, Not started / In progress / Done, 5 Outstanding to 1 Unsatisfactory, Submit, receipt, SY, SAO.
 * landing.test.ts keeps out the ones LEAF doesn't use (docs/DECISIONS.md 78).
 */

const best = SCALE[0]!;
const worst = SCALE[SCALE.length - 1]!;

export const STEPS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "person_add",
    title: "Activate your account",
    body: "Your account is already set up by the SAO. Prove it's you with your Student ID, then choose a password.",
  },
  {
    icon: "assignment",
    title: "Open My Forms",
    body: "You get one form for each class you're in, grouped by instructor.",
  },
  {
    icon: "star",
    title: "Rate your instructors",
    body: `Tap ${best.value} (${best.label}) to ${worst.value} (${worst.label}) for each statement. Add a comment if you want to.`,
  },
  {
    icon: "receipt_long",
    title: "Submit and get your receipt",
    body: "When all your forms are submitted, your receipt is ready to show, print or download.",
  },
];

export const FEATURES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "shield",
    title: "Confidential",
    body: "Instructors only see combined results. No one is shown which student gave which rating.",
  },
  {
    icon: "timer",
    title: `About ${MINUTES_PER_FORM} minutes a form`,
    body: "One tap for each statement, in three short parts.",
  },
  {
    icon: "cloud_done",
    title: "Saves every tap",
    body: "Stop anytime and continue later. If your signal drops, your answers wait on your phone.",
  },
  {
    icon: "smartphone",
    title: "Works on your phone",
    body: "Made for phones first. It works on a tablet or computer too.",
  },
  {
    icon: "install_mobile",
    title: "Install it like an app",
    body: "Put LEAF on your home screen and open it with one tap.",
  },
  {
    icon: "notifications_active",
    title: "Reminders",
    body: "Turn them on, and LEAF tells you when an evaluation opens and before it closes.",
  },
];

export type FaqLink = { href: string; label: string };

/** The questions; "When is the deadline?" takes its answer from the live period. */
export const faq = (deadline: string): { q: string; a: string; link?: FaqLink }[] => [
  {
    q: "Who can evaluate?",
    a: "Students on the SAO's list for the semester whose college is part of the evaluation. You don't register: your account is already set up, you only activate it.",
    link: { href: "/activate", label: "Activate your account" },
  },
  {
    q: "I forgot my password. What do I do?",
    a: "Prove it's you again, the same way as when you activated, then choose a new password. You don't need to go to the SAO.",
    link: { href: "/forgot", label: "Forgot password?" },
  },
  {
    q: "A class or instructor is missing or wrong",
    a: 'Tell the SAO with Report a Problem. If a class on your list isn\'t yours, tap "Not my class" in My Forms.',
    link: { href: "/report?from=/", label: "Report a Problem" },
  },
  {
    q: "Can I change my answers after I submit?",
    a: "No. A submitted form is locked. Until you tap Submit, you can change any answer.",
  },
  {
    q: "Will my instructor know what I answered?",
    a: "No. Instructors get averages, counts and comments, without names. Don't write anything in a comment that identifies you.",
    link: { href: "/privacy?from=/", label: "Privacy notice" },
  },
  { q: "When is the deadline?", a: deadline },
];

const sample = (
  classId: number,
  courseCode: string,
  title: string,
  instructor: string,
  status: FormCard["status"],
  answered: number,
): FormCard => ({ classId, courseCode, title, instructor, status, answered, section: "BSIT 3A Day" });

/** The hero's picture of My Forms. Plainly made up: no real or real-sounding instructor. */
export const SAMPLE_FORMS: FormCard[] = [
  sample(1, "IT 311", "Information Management", "Instructor A", "done", 30),
  sample(2, "IT 312", "Networking 2", "Instructor A", "in_progress", 12),
  sample(3, "GE 108", "Ethics", "Instructor B", "not_started", 0),
  sample(4, "IT 313", "Systems Integration", "Instructor C", "done", 30),
  sample(5, "PE 103", "Team Sports", "Instructor D", "done", 30),
];
