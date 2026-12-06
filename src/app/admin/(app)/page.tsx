import type { Metadata } from "next";
import Link from "next/link";
import { Badge, VdBadge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { Meter } from "@/components/sao/Meter";
import { StatCard } from "@/components/sao/StatCard";
import { Icon } from "@/components/ui/Icon";
import { requireAdmin } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/format";
import { recentActivity } from "@/modules/audit/server";
import { NEXT_STEP, nextStep } from "@/modules/dashboard/next-step";
import { currentSemesterState } from "@/modules/dashboard/server";
import { listProblems, unsolvedCount } from "@/modules/problems/server";
import { categoryLabel } from "@/modules/problems/rules";
import { allColleges, countedPeriods, pickPeriod, progressRows, semesterSections } from "@/modules/progress/server";
import { byCollege, percent, showPercent, tally } from "@/modules/progress/summary";
import { instructorResults } from "@/modules/results/server";
import { showMean } from "@/modules/sast/scoring";
import { AdminTopBar } from "./AdminTopBar";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Dashboard (dashboard/code.html, docs/SPEC.md > SAO screens): the open period at a glance (or the latest
 * closed one), the one next step for the semester, unsolved problem reports and recent SAO activity.
 * Flagged instructors show after closing, or while open marked provisional. No maths here: counts come from
 * src/modules/progress, means from src/modules/sast.
 */
export default async function DashboardPage() {
  await requireAdmin();
  const [periods, semester, unsolved, problems, activity] = await Promise.all([
    countedPeriods(),
    currentSemesterState(),
    unsolvedCount(),
    listProblems("new", "", 1),
    recentActivity(8),
  ]);
  const period = pickPeriod(periods, null);
  const step = nextStep({ period: semester.period, classesThisSemester: semester.classes });

  const [rows, sections, colleges, results] = period
    ? await Promise.all([
        progressRows(period.id),
        semesterSections(period.semesterId),
        allColleges(),
        instructorResults(period.id),
      ])
    : [[], [], [], []];
  const t = tally(rows);
  const perCollege = byCollege(rows, sections, colleges);
  const flagged = results.filter((r) => r.result.flagged).sort((a, b) => a.result.overall.mean - b.result.overall.mean);
  const provisional = period?.status === "open";

  return (
    <>
      <AdminTopBar
        title="Dashboard"
        subtitle={period ? `${period.label} · ${provisional ? "open" : "closed"}` : "Nothing to monitor yet"}
      />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <section
          aria-label="Key metrics"
          className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          <StatCard
            label="Evaluation period"
            icon="calendar_today"
            value={period ? period.label.replace(", SY ", " · ") : "—"}
            chip={
              period ? { text: provisional ? "Open" : "Closed", tone: provisional ? "success" : "neutral" } : undefined
            }
            note={
              !period
                ? "No period has opened yet"
                : provisional
                  ? period.closesAt
                    ? `Closes ${formatDateTime(period.closesAt)}`
                    : "Closes when you close it"
                  : `Closed ${period.closedAt ? formatDateTime(period.closedAt) : ""}`
            }
          />
          <StatCard
            label="Forms submitted"
            icon="assignment_turned_in"
            value={period ? t.formsSubmitted.toLocaleString() : "—"}
            note={period ? `of ${t.formsDue.toLocaleString()} forms due` : "Counts start when a period opens"}
          />
          <StatCard
            label="Completion rate"
            icon="donut_large"
            value={period ? showPercent(t.done, t.students) : "—"}
            note={
              period
                ? `${t.done.toLocaleString()} of ${t.students.toLocaleString()} students finished`
                : "Students who finished every form"
            }
          />
          <StatCard
            label="Flagged instructors"
            icon="warning"
            tone="danger"
            value={period ? flagged.length.toLocaleString() : "—"}
            chip={provisional ? { text: "Provisional", tone: "warning" } : undefined}
            note={
              provisional
                ? "Overall Satisfactory or lower so far; final after closing"
                : "Overall Satisfactory or lower"
            }
          />
        </section>

        {step && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/40 bg-primary-soft/40 p-6">
            <div className="flex max-w-2xl flex-col gap-1">
              <span className="font-label text-label-md text-primary">
                Next step{semester.label ? ` · ${semester.label}` : ""}
              </span>
              <h2 className="font-title text-title-lg text-ink">{NEXT_STEP[step].title}</h2>
              <p className="font-body text-body-md text-ink-2">{NEXT_STEP[step].text}</p>
            </div>
            <Button href={NEXT_STEP[step].href} icon="arrow_forward">
              {NEXT_STEP[step].action}
            </Button>
          </section>
        )}

        {period && perCollege.length > 0 && (
          <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
            <header className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-title-lg text-ink">Completion by college</h2>
                <p className="font-body text-body-sm text-ink-2">Students who finished every form · {period.label}</p>
              </div>
              <Link href="/admin/progress" className="flex items-center gap-1 font-label text-label-lg text-primary">
                Sections and rosters <Icon name="arrow_forward" className="text-[18px]" />
              </Link>
            </header>
            <ul className="flex flex-col gap-4">
              {perCollege.map((c) => (
                <li key={c.id} className="flex flex-col gap-1.5">
                  <span className="flex justify-between gap-4 font-body text-body-md text-ink">
                    <span>{c.name}</span>
                    <span className="font-mono text-mono-sm text-ink-2 tabular-nums">
                      {showPercent(c.tally.done, c.tally.students)} ({c.tally.done.toLocaleString()} /{" "}
                      {c.tally.students.toLocaleString()})
                    </span>
                  </span>
                  <Meter value={percent(c.tally.done, c.tally.students)} label={`${c.code} completion`} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {period && (
            <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-6">
              <header className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-title text-title-lg text-ink">
                  Instructors to review
                  {provisional && <Badge tone="warning">Provisional</Badge>}
                </h2>
                <Link href="/admin/results?flagged=1" className="font-label text-label-lg text-primary">
                  Results
                </Link>
              </header>
              {flagged.length === 0 ? (
                <p className="font-body text-body-md text-ink-2">
                  {results.length === 0 ? "No forms submitted yet." : "No instructor is rated Satisfactory or lower."}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-line">
                  {flagged.slice(0, 6).map((r) => (
                    <li key={r.instructorId} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-body text-body-md text-ink">{r.name}</span>
                        <span className="font-body text-body-sm text-ink-2">
                          {r.collegeCode} · {r.result.forms} form{r.result.forms === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-mono-md tabular-nums">{showMean(r.result.overall.mean)}</span>
                        <VdBadge vd={r.result.overall.vd} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {flagged.length > 6 && (
                <p className="font-body text-body-sm text-ink-2">And {flagged.length - 6} more on Results.</p>
              )}
            </section>
          )}

          <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-6">
            <header className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-title text-title-lg text-ink">
                Problem reports
                {unsolved > 0 && (
                  <Badge tone="warning" dot>
                    {unsolved.toLocaleString()} unsolved
                  </Badge>
                )}
              </h2>
              <Link href="/admin/problem-reports" className="font-label text-label-lg text-primary">
                All reports
              </Link>
            </header>
            {problems.items.length === 0 ? (
              <p className="font-body text-body-md text-ink-2">Nothing waiting.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {problems.items.slice(0, 4).map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/admin/problem-reports?view=${r.id}`}
                      className="flex flex-col gap-0.5 py-2.5 hover:text-primary"
                    >
                      <span className="font-body text-body-md text-ink">{categoryLabel(r.category)}</span>
                      <span className="line-clamp-1 font-body text-body-sm text-ink-2">
                        {formatDateTime(r.createdAt)} · {r.message}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-6 lg:col-span-2">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-lg text-ink">Recent activity</h2>
              <Link href="/admin/settings?tab=audit" className="font-label text-label-lg text-primary">
                Audit log
              </Link>
            </header>
            {activity.length === 0 ? (
              <p className="font-body text-body-md text-ink-2">No SAO activity yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line">
                {activity.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                  >
                    <span className="min-w-0 font-body text-body-md break-words text-ink">
                      <strong className="font-label text-label-lg">{a.who}</strong> {a.what}
                      {a.target && <span className="text-ink-2"> · {a.target}</span>}
                    </span>
                    <span className="shrink-0 font-mono text-mono-sm text-ink-2">{formatDateTime(a.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
