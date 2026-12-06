import type { Metadata } from "next";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { Card } from "@/components/student/Card";
import { PillButton } from "@/components/student/PillButton";
import { ProgressBar } from "@/components/student/ProgressBar";
import { StatusChip } from "@/components/student/StatusChip";
import { StudentFrame } from "@/components/student/StudentFrame";
import { StudentNotice } from "@/components/student/StudentNotice";
import { CampusSeal } from "@/components/ui/CampusSeal";
import { Icon } from "@/components/ui/Icon";
import { currentSections, requireStudent } from "@/lib/auth/student";
import { formatDateTime } from "@/lib/format";
import { RECEIPT_NOT_CONFIGURED } from "@/modules/receipts/code";
import { type Receipt, studentReceipt } from "@/modules/receipts/server";
import { remaining } from "@/modules/receipts/view";
import { NotificationBell } from "../_forms/NotificationBell";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "My Receipt" };

/**
 * Proof that the student finished (docs/plans/completion-receipt.md). A receipt, with Print and Download PDF, only
 * once every form that counts is submitted; until then a checklist with no code. Never a score.
 */
export default async function ReceiptPage() {
  const student = await requireStudent();
  const [receipt, sections] = await Promise.all([studentReceipt(student.id), currentSections(student.id)]);

  return (
    <StudentFrame withNav>
      <div className="print:hidden">
        <AppBar title="My Receipt" actions={<NotificationBell studentId={student.id} />} />
      </div>
      <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg print:p-0">
        {!receipt ? (
          <Empty title="No receipt yet">
            Your receipt appears here once you have submitted every form in an evaluation.
          </Empty>
        ) : !receipt.complete ? (
          <Checklist receipt={receipt} />
        ) : !receipt.code ? (
          <StudentNotice tone="error">{RECEIPT_NOT_CONFIGURED}</StudentNotice>
        ) : (
          <>
            <ReceiptCard
              receipt={receipt}
              code={receipt.code}
              name={student.name}
              studentId={student.studentId}
              sections={sections.join(", ") || "Irregular"}
            />
            <div className="flex flex-col gap-gutter-sm print:hidden">
              <PillButton href="/receipt/pdf" download icon="download" block large>
                Download PDF
              </PillButton>
              <PrintButton />
              <p className="text-center font-body text-body-sm text-on-surface-variant">
                Show this screen, the PDF or a printout at the SAO. They check the code with your Student ID.
              </p>
            </div>
          </>
        )}
      </main>
      <div className="print:hidden">
        <BottomNav current="/profile" />
      </div>
    </StudentFrame>
  );
}

function ReceiptCard({
  receipt,
  code,
  name,
  studentId,
  sections,
}: {
  receipt: Receipt;
  code: string;
  name: string;
  studentId: string;
  sections: string;
}) {
  return (
    <Card as="section" className="gap-gutter-md print:border-on-surface">
      <header className="flex items-center gap-gutter-md">
        <CampusSeal size={44} />
        <div className="flex flex-col">
          <span className="font-label text-label-md text-on-surface-variant">CTU Danao · LEAF</span>
          <h1 className="flex items-center gap-gutter-xs font-title text-title-lg text-on-surface">
            <Icon name="check_circle" filled className="text-[22px] text-success" /> Evaluation complete
          </h1>
        </div>
      </header>

      <dl className="grid grid-cols-[88px_1fr] gap-y-gutter-xs font-body text-body-md">
        <dt className="text-on-surface-variant">Name</dt>
        <dd className="text-on-surface">{name}</dd>
        <dt className="text-on-surface-variant">Student ID</dt>
        <dd className="font-mono text-mono-md text-on-surface">{studentId}</dd>
        <dt className="text-on-surface-variant">Section</dt>
        <dd className="text-on-surface">{sections}</dd>
        <dt className="text-on-surface-variant">Evaluation</dt>
        <dd className="text-on-surface">{receipt.periodLabel}</dd>
      </dl>

      <div className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-lg text-on-surface">
          {receipt.done} of {receipt.total} forms submitted
        </span>
        <ul className="flex flex-col divide-y divide-outline-variant/60 border-y border-outline-variant/60">
          {receipt.lines.map((l) => (
            <li key={l.classId} className="flex items-start justify-between gap-gutter-sm py-gutter-sm">
              <span className="flex min-w-0 flex-col">
                <span className="font-label text-label-lg text-on-surface">{l.courseCode}</span>
                <span className="font-body text-body-sm text-on-surface-variant">{l.instructor}</span>
              </span>
              <span className="shrink-0 text-right font-body text-body-sm text-on-surface-variant">
                {l.submittedAt ? (
                  <>
                    Submitted
                    <br />
                    {formatDateTime(l.submittedAt)}
                  </>
                ) : (
                  "Removed: not my class"
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col items-center gap-gutter-xs rounded-md border border-outline bg-surface px-gutter-md py-gutter-md">
        <span className="font-label text-label-md text-on-surface-variant">Receipt code</span>
        <output aria-label="Receipt code" className="font-mono text-[26px] leading-8 tracking-wide text-on-surface">
          {code}
        </output>
      </div>
      <p className="text-center font-body text-body-sm text-on-surface-variant">
        Issued {formatDateTime(new Date())} · no ratings or comments are shown
      </p>
    </Card>
  );
}

function Checklist({ receipt }: { receipt: Receipt }) {
  const left = remaining(receipt);
  const next = left[0];
  return (
    <>
      <h1 className="font-headline text-headline-sm text-on-surface">Not complete yet</h1>
      <StudentNotice tone="info">
        You get your receipt once every form for <strong>{receipt.periodLabel}</strong> is submitted. Submitting some
        of them is not enough.
      </StudentNotice>
      <div className="flex flex-col gap-gutter-sm">
        <span className="font-title text-title-md text-on-surface">
          {receipt.done} of {receipt.total} forms submitted
        </span>
        <ProgressBar value={receipt.done} max={Math.max(receipt.total, 1)} label="Forms submitted" />
      </div>
      {left.length > 0 && (
        <section className="flex flex-col gap-gutter-sm" aria-label="Forms left">
          <h2 className="font-title text-title-md text-on-surface">Still to do</h2>
          {left.map((l) => (
            <Card key={l.classId}>
              <div className="flex items-start justify-between gap-gutter-sm">
                <span className="flex min-w-0 flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-primary">{l.courseCode}</span>
                  <span className="font-body text-body-md text-on-surface">{l.instructor}</span>
                </span>
                <StatusChip status={l.status} />
              </div>
            </Card>
          ))}
        </section>
      )}
      {receipt.periodOpen && next ? (
        <PillButton href={`/rate/${next.classId}`} block large icon="arrow_forward">
          Continue: {next.courseCode}
        </PillButton>
      ) : !receipt.periodOpen ? (
        <StudentNotice tone="error">
          This evaluation closed before every form was submitted, so there is no receipt. If you think that&apos;s
          wrong, use Report a Problem.
        </StudentNotice>
      ) : null}
    </>
  );
}

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-gutter-md rounded-md bg-surface-container-low px-gutter-lg py-section text-center">
      <Icon name="receipt_long" className="text-[40px] text-on-surface-variant" />
      <h1 className="font-title text-title-lg text-on-surface">{title}</h1>
      <p className="font-body text-body-md text-on-surface-variant">{children}</p>
    </div>
  );
}
