import type { Metadata } from "next";
import Link from "next/link";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { Card } from "@/components/student/Card";
import { PillButton } from "@/components/student/PillButton";
import { ProgressBar } from "@/components/student/ProgressBar";
import { StatusChip } from "@/components/student/StatusChip";
import { StudentFrame } from "@/components/student/StudentFrame";
import { StudentNotice } from "@/components/student/StudentNotice";
import { Icon } from "@/components/ui/Icon";
import { requireStudent } from "@/lib/auth/student";
import { formatDateTime } from "@/lib/format";
import { myForms, openPeriod } from "@/modules/forms/server";
import { type FormCard, byInstructor, progress } from "@/modules/forms/summary";
import { readVapid } from "@/modules/notifications/push";
import { NotMineButton } from "../_forms/NotMineButton";
import { NotificationBell } from "../_forms/NotificationBell";
import { PendingDrafts } from "../_forms/PendingDrafts";
import { PushSync } from "../_forms/PushSync";

export const metadata: Metadata = { title: "My Forms" };

/** My forms (docs/SPEC.md > Student side): classes in the open period, grouped by instructor. */
export default async function FormsPage() {
  const student = await requireStudent();
  const [period, cards] = await Promise.all([openPeriod(), myForms(student.id)]);
  const p = progress(cards);
  const removed = cards.filter((c) => c.status === "not_mine");
  const groups = byInstructor(cards);
  const allDone = p.total > 0 && p.done === p.total;

  return (
    <StudentFrame withNav className={p.total > 0 && !allDone ? "pb-52" : undefined}>
      <AppBar title="My Forms" actions={<NotificationBell studentId={student.id} />} />
      <PushSync publicKey={readVapid()?.publicKey ?? null} />
      <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg">
        <h1 className="font-headline text-headline-sm text-on-surface">Hi, {student.firstName}</h1>
        <PendingDrafts student={student.id} period={period?.id ?? null} />

        {!period ? (
          <Empty icon="calendar_today" title="No evaluation is open right now">
            The SAO will announce when you can rate your instructors. Come back then.
          </Empty>
        ) : !period.started ? (
          <Empty icon="calendar_today" title={`${period.label} opens soon`}>
            You can start rating on {formatDateTime(period.opensAt!)}.
          </Empty>
        ) : (
          <>
            <StudentNotice tone="info">
              <strong className="font-label text-label-lg">{period.label}</strong>
              {period.closesAt ? ` closes on ${formatDateTime(period.closesAt)}.` : " is open."} Your ratings are
              confidential: instructors only see combined results.
            </StudentNotice>

            {cards.length === 0 ? (
              <Empty icon="assignment" title="No classes to rate">
                If you think that&apos;s wrong, use Report a Problem so the SAO can check your enrolment.
              </Empty>
            ) : allDone ? (
              <AllDone total={p.total} />
            ) : null}

            {groups.map((g) => (
              <section key={g.instructor} className="flex flex-col gap-gutter-sm" aria-label={g.instructor}>
                <h2 className="font-title text-title-md text-on-surface">{g.instructor}</h2>
                {g.cards.map((c) => (
                  <FormCardView key={c.classId} c={c} />
                ))}
              </section>
            ))}

            {removed.length > 0 && (
              <details className="rounded-md border border-outline-variant/60 p-gutter-md">
                <summary className="cursor-pointer font-label text-label-lg text-on-surface-variant">
                  Removed as &quot;not my class&quot; ({removed.length})
                </summary>
                <ul className="flex flex-col gap-gutter-sm pt-gutter-md">
                  {removed.map((c) => (
                    <li key={c.classId} className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-md text-on-surface">
                        {c.courseCode} · {c.instructor}
                      </span>
                      <NotMineButton classId={c.classId} notMine={false} label={c.courseCode} />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </main>

      {period?.started && p.total > 0 && !allDone && (
        <div className="fixed bottom-20 left-1/2 z-20 flex w-full max-w-[390px] -translate-x-1/2 flex-col gap-gutter-sm border-t border-outline-variant/50 bg-surface px-page-margin py-gutter-md">
          <div className="flex items-baseline justify-between">
            <span className="font-title text-title-md text-on-surface">
              {p.done} of {p.total} forms done
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">about {p.minutesLeft} min left</span>
          </div>
          <ProgressBar value={p.done} max={p.total} label="Forms done" />
          {p.next && (
            <PillButton href={`/rate/${p.next.classId}`} block large icon="arrow_forward">
              Continue: {p.next.courseCode}
            </PillButton>
          )}
        </div>
      )}
      <BottomNav />
    </StudentFrame>
  );
}

function FormCardView({ c }: { c: FormCard }) {
  const done = c.status === "done";
  return (
    <Card>
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex min-w-0 flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-primary">{c.courseCode}</span>
          <span className="font-title text-title-md text-on-surface">{c.title}</span>
          <span className="font-body text-body-sm text-on-surface-variant">{c.section}</span>
        </div>
        <StatusChip status={c.status} />
      </div>
      {c.status === "in_progress" && (
        <ProgressBar value={c.answered} max={30} label={`${c.answered} of 30 rated`} className="mt-gutter-xs" />
      )}
      <div className="flex items-center justify-between gap-gutter-sm">
        {done ? (
          <span className="flex items-center gap-gutter-xs font-body text-body-sm text-on-surface-variant">
            <Icon name="lock" className="text-[16px]" /> Submitted
          </span>
        ) : (
          <NotMineButton classId={c.classId} notMine label={c.courseCode} />
        )}
        {!done && (
          <PillButton href={`/rate/${c.classId}`} variant={c.status === "in_progress" ? "filled" : "tonal"}>
            {c.status === "in_progress" ? `Continue · ${c.answered}/30` : "Rate"}
          </PillButton>
        )}
      </div>
    </Card>
  );
}

function Empty({
  icon,
  title,
  children,
}: {
  icon: "calendar_today" | "assignment";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-gutter-md rounded-md bg-surface-container-low px-gutter-lg py-section text-center">
      <Icon name={icon} className="text-[40px] text-on-surface-variant" />
      <h2 className="font-title text-title-lg text-on-surface">{title}</h2>
      <p className="font-body text-body-md text-on-surface-variant">{children}</p>
    </div>
  );
}

function AllDone({ total }: { total: number }) {
  return (
    <div className="flex flex-col items-center gap-gutter-md rounded-md bg-success-container px-gutter-lg py-section text-center text-on-success-container">
      <Icon name="check_circle" filled className="text-[48px]" />
      <h2 className="font-title text-title-lg">
        {total === 1 ? "Your form is done." : `All ${total} forms done.`} Thank you!
      </h2>
      <p className="font-body text-body-md">Your receipt is ready: show it at the SAO if they ask.</p>
      <PillButton href="/receipt" icon="receipt_long" large>
        View my receipt
      </PillButton>
      <Link href="/profile" className="font-label text-label-lg underline">
        Log out
      </Link>
    </div>
  );
}
