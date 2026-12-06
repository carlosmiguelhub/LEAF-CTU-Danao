import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VdBadge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { type Column, DataTable } from "@/components/sao/DataTable";
import { Notice } from "@/components/sao/Notice";
import { StatCard } from "@/components/sao/StatCard";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { requireAdmin } from "@/lib/auth/admin";
import { showPercent } from "@/modules/progress/summary";
import { countedPeriods, pickPeriod } from "@/modules/progress/server";
import { type ClassRow, MIN_FORMS_FOR_DETAIL } from "@/modules/results/detail";
import { getInstructorDetail } from "@/modules/results/server";
import { PARTS, type VdCode } from "@/modules/sast/instrument";
import { isFlagged, showMean, vdLabel } from "@/modules/sast/scoring";
import { AdminTopBar } from "../../AdminTopBar";

export const metadata: Metadata = { title: "Instructor results" };

const CHIP: Record<VdCode, "success" | "neutral" | "warning" | "danger"> = {
  O: "success",
  VS: "neutral",
  S: "warning",
  F: "danger",
  U: "danger",
};

/**
 * One instructor (instructor_detail/code.html, docs/SPEC.md > Consolidated report): their result pooled over
 * every class, the response rate, each class, all 30 item means and the comments, unnamed and in random order.
 */
export default async function InstructorPage({
  params,
  searchParams,
}: {
  params: Promise<{ instructorId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const id = Number((await params).instructorId);
  const wanted = Number((await searchParams).period);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const period = pickPeriod(await countedPeriods(), Number.isInteger(wanted) ? wanted : null);
  if (!period) notFound();
  const detail = await getInstructorDetail(period.id, id);
  if (!detail) notFound();

  const { person, result, classes, items, rate, comments, detailHidden } = detail;
  const provisional = period.status === "open";
  const back = `/admin/results?period=${period.id}`;

  return (
    <>
      <AdminTopBar
        title="Instructor results"
        subtitle={`${period.label} · ${provisional ? "open, provisional" : "final"}`}
      />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <Link href={back} className="inline-flex w-fit items-center gap-1.5 text-ink-2 hover:text-ink">
          <Icon name="arrow_back" className="text-[18px]" />
          <span className="font-label text-label-md">Back to Results</span>
        </Link>

        {provisional && (
          <Notice tone="warning">
            <strong>Provisional.</strong> The period is still open, so these numbers change as forms come in. The PDF is
            ready once it closes.
          </Notice>
        )}

        <section className="flex flex-wrap items-center justify-between gap-6 rounded-lg border border-line bg-surface p-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-md text-ink">{person.name}</h2>
            <p className="font-body text-body-md text-ink-2">
              {[person.rank, `${person.collegeName} (${person.collegeCode})`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex items-center gap-6">
            <dl className="flex items-center gap-6 border-r border-line pr-6">
              <div className="flex flex-col-reverse">
                <dt className="font-label text-label-sm text-ink-2">Respondents</dt>
                <dd className="font-mono text-mono-lg text-ink tabular-nums">{result?.forms ?? 0}</dd>
              </div>
              <div className="flex flex-col-reverse">
                <dt className="font-label text-label-sm text-ink-2">Overall</dt>
                <dd className="font-mono text-mono-lg text-primary tabular-nums">
                  {result ? showMean(result.overall.mean) : "—"}
                </dd>
              </div>
              {result && (
                <div className="flex flex-col-reverse items-start gap-1">
                  <dt className="font-label text-label-sm text-ink-2">{vdLabel(result.overall.vd)}</dt>
                  <dd>
                    <VdBadge vd={result.overall.vd} />
                  </dd>
                </div>
              )}
            </dl>
            {!provisional && result && (
              <Button
                href={`/admin/reports/instructor?period=${period.id}&instructor=${person.instructorId}`}
                download
                icon="picture_as_pdf"
              >
                Download instructor PDF
              </Button>
            )}
          </div>
        </section>

        {!result ? (
          <Notice tone="info">No counted forms for this instructor in this period yet.</Notice>
        ) : (
          <section
            aria-label="Part means"
            className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-4"
          >
            {result.parts.map((p) => (
              <StatCard
                key={p.part}
                label={`Part ${p.roman} ${p.title}`}
                icon="analytics"
                value={showMean(p.mean)}
                chip={{ text: p.vd, tone: CHIP[p.vd] }}
                note={`${vdLabel(p.vd)} · scale 1–5`}
              />
            ))}
            <StatCard
              label="Response rate"
              icon="donut_large"
              value={showPercent(rate.submitted, rate.due)}
              note={`${rate.submitted.toLocaleString()} of ${rate.due.toLocaleString()} students due submitted`}
            />
          </section>
        )}
        {result?.flagged && (
          <Notice tone="warning">
            Flagged: the overall rating is {vdLabel(result.overall.vd)}, Satisfactory or lower.
          </Notice>
        )}

        <section className="flex flex-col gap-3">
          <h3 className="font-title text-title-lg text-ink">Per class</h3>
          <DataTable
            caption="Results per class"
            columns={classColumns}
            rows={classes}
            rowKey={(c) => String(c.classId)}
            highlight={(c) => !!c.result?.flagged}
          />
        </section>

        {detailHidden && (
          <Notice tone="info">
            Item averages and comments show once at least {MIN_FORMS_FOR_DETAIL} forms are counted, so no student can be
            picked out from their answers.
          </Notice>
        )}

        {items.length > 0 && (
          <section className="overflow-hidden rounded-lg border border-line bg-surface">
            <header className="flex items-center gap-2 border-b border-line px-6 py-4">
              <h3 className="font-title text-title-lg text-ink">Item averages</h3>
              <span className="rounded-full bg-primary-soft px-2 py-0.5 font-mono text-mono-sm text-on-primary-soft">
                {items.length}
              </span>
            </header>
            {PARTS.map((part) => (
              <div key={part.no}>
                <h4 className="border-b border-line bg-surface-2 px-6 py-2 font-label text-label-md text-ink-2">
                  Part {part.roman} · {part.title}
                </h4>
                <ul className="divide-y divide-line">
                  {items
                    .filter((it) => it.part === part.no)
                    .map((it) => (
                      <li
                        key={it.no}
                        className={cx(
                          "flex items-center justify-between gap-4 px-6 py-3",
                          isFlagged(it.mean) && "bg-warning-soft",
                        )}
                      >
                        <span className="font-body text-body-md text-ink">
                          {it.no}. {it.text}
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-mono-md font-semibold text-ink tabular-nums">
                            {showMean(it.mean)}
                          </span>
                          <VdBadge vd={it.vd} className="w-10 text-center" />
                        </span>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </section>
        )}

        {result && !detailHidden && (
          <section className="overflow-hidden rounded-lg border border-line bg-surface">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-6 py-4">
              <div className="flex items-center gap-2">
                <h3 className="font-title text-title-lg text-ink">Comments and suggestions</h3>
                <span className="rounded-full bg-primary-soft px-2 py-0.5 font-mono text-mono-sm text-on-primary-soft">
                  {comments.length}
                </span>
              </div>
              <span className="font-body text-body-sm text-ink-2">Without names, in random order</span>
            </header>
            {comments.length === 0 ? (
              <p className="px-6 py-6 font-body text-body-md text-ink-2">No comments.</p>
            ) : (
              <ul className="divide-y divide-line">
                {comments.map((c, i) => (
                  <li key={i} className="px-6 py-3 font-body text-body-md whitespace-pre-line text-ink">
                    {c}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </main>
    </>
  );
}

const mean = (i: 0 | 1 | 2, header: string): Column<ClassRow> => ({
  key: `part${i + 1}`,
  header,
  numeric: true,
  cell: (c) =>
    c.result ? (
      <span className="inline-flex items-baseline gap-1.5">
        {showMean(c.result.parts[i]!.mean)}
        <span className="w-6 text-left text-mono-sm text-ink-2">{c.result.parts[i]!.vd}</span>
      </span>
    ) : (
      "—"
    ),
});

const classColumns: Column<ClassRow>[] = [
  {
    key: "class",
    header: "Class",
    cell: (c) => (
      <span className="flex flex-col">
        <span className="font-mono text-mono-md text-ink">{c.courseCode}</span>
        <span className="font-body text-body-sm text-ink-2">{c.subjectTitle}</span>
      </span>
    ),
  },
  { key: "section", header: "Section", cell: (c) => c.section },
  { key: "forms", header: "Forms / due", numeric: true, cell: (c) => `${c.forms} / ${c.due}` },
  mean(0, "Management"),
  mean(1, "Performance"),
  mean(2, "Personality"),
  {
    key: "overall",
    header: "Overall",
    numeric: true,
    cell: (c) =>
      c.result ? (
        <span className="inline-flex items-center gap-2 font-semibold">
          {showMean(c.result.overall.mean)}
          <VdBadge vd={c.result.overall.vd} />
        </span>
      ) : (
        <span className="font-body text-body-sm text-ink-2">
          {c.hidden ? `Under ${MIN_FORMS_FOR_DETAIL} forms: hidden` : "No forms"}
        </span>
      ),
  },
];
