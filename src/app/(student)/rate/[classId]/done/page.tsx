import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PillButton } from "@/components/student/PillButton";
import { ProgressBar } from "@/components/student/ProgressBar";
import { StudentFrame } from "@/components/student/StudentFrame";
import { requireStudent } from "@/lib/auth/student";
import { myForms } from "@/modules/forms/server";
import { progress } from "@/modules/forms/summary";

export const metadata: Metadata = { title: "Submitted" };

/**
 * After Submit (submitted/code.html, with a small SVG instead of the embedded image). No score, ever. Once every form
 * is submitted it leads to the receipt (/receipt).
 */
export default async function DonePage({ params }: { params: Promise<{ classId: string }> }) {
  const student = await requireStudent();
  const { classId: raw } = await params;
  if (!/^\d{1,9}$/.test(raw)) notFound();
  const cards = await myForms(student.id);
  const card = cards.find((c) => c.classId === Number(raw));
  if (!card) redirect("/forms");
  if (card.status !== "done") redirect(`/rate/${card.classId}`);
  const p = progress(cards);
  const allDone = p.done === p.total;

  return (
    <StudentFrame className="items-center justify-center gap-section px-page-margin py-section text-center">
      <DoneMark />
      <div className="flex flex-col gap-gutter-sm">
        <h1 className="font-headline text-headline-sm text-on-surface">
          {allDone ? "All done. Thank you!" : "Submitted"}
        </h1>
        <p className="font-body text-body-lg text-on-surface-variant">
          {card.courseCode} · {card.instructor}.{" "}
          {allDone ? "Your receipt is ready on your phone." : "You get your receipt once every form is submitted."}
        </p>
      </div>
      <div className="flex w-full flex-col gap-gutter-sm">
        <span className="font-title text-title-md text-on-surface">
          {p.done} of {p.total} forms done
        </span>
        <ProgressBar value={p.done} max={p.total} label="Forms done" />
      </div>
      <div className="flex w-full flex-col gap-gutter-sm">
        {p.next ? (
          <>
            <PillButton href={`/rate/${p.next.classId}`} block large icon="arrow_forward">
              Next: {p.next.courseCode}
            </PillButton>
            <PillButton href="/forms" variant="text" block>
              Back to My Forms
            </PillButton>
          </>
        ) : (
          <>
            <PillButton href="/receipt" block large icon="receipt_long">
              View my receipt
            </PillButton>
            <PillButton href="/forms" variant="text" block>
              Back to My Forms
            </PillButton>
          </>
        )}
      </div>
    </StudentFrame>
  );
}

/** A leaf with a check: LEAF's mark, small enough to ship inline. */
function DoneMark() {
  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28" role="img" aria-label="Submitted">
      <circle cx="60" cy="60" r="56" className="fill-success-container" />
      <path
        d="M36 78c0-24 18-42 48-44-2 30-20 48-44 48-2 0-4 0-4-4z"
        className="fill-surface stroke-success"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M48 60l8 8 16-16"
        fill="none"
        className="stroke-success"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
