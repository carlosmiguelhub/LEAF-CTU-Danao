import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/sao/AutoRefresh";
import { Badge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { CopyButton } from "@/components/sao/CopyButton";
import { type Column, DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { Meter } from "@/components/sao/Meter";
import { Select } from "@/components/sao/Select";
import { StatCard } from "@/components/sao/StatCard";
import { cx } from "@/components/ui/cx";
import { requireAdmin } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/format";
import { type ProgressParams, progressHref, readProgressParams } from "@/modules/progress/params";
import {
  type InstructorProgress,
  type RosterEntry,
  allColleges,
  countedPeriods,
  instructorProgress,
  pickPeriod,
  progressRows,
  sectionRoster,
  semesterSections,
} from "@/modules/progress/server";
import {
  type RosterStatus,
  STATUS_LABEL,
  type SectionProgress,
  byCollege,
  bySection,
  mayorLink,
  percent,
  showPercent,
  tally,
} from "@/modules/progress/summary";
import { ActionForm, SubmitButton } from "@/components/sao/ActionForm";
import { REMIND_EVERY_HOURS, lastReminderAt } from "@/modules/notifications/server";
import { nextReminderAt } from "@/modules/notifications/due";
import { readVapid } from "@/modules/notifications/push";
import { AdminTopBar } from "../AdminTopBar";
import { sendReminder } from "./actions";

export const metadata: Metadata = { title: "Progress" };

const STATUS_TONE: Record<RosterStatus, "neutral" | "warning" | "primary" | "success"> = {
  not_signed_in: "neutral",
  not_started: "warning",
  in_progress: "primary",
  done: "success",
};

/**
 * Progress (progress/code.html, docs/SPEC.md > Progress): who has finished, by college, section and
 * instructor. Counts and names only, never a score. Re-reads every minute.
 */
export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const p = readProgressParams(await searchParams);
  const periods = await countedPeriods();
  const period = pickPeriod(periods, p.period);

  if (!period) {
    return (
      <>
        <AdminTopBar title="Progress" subtitle="Who has finished rating" />
        <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-4 p-4 sm:p-6 lg:p-8">
          <section className="flex flex-col items-start gap-3 rounded-lg border border-line bg-surface p-6">
            <h2 className="font-title text-title-lg text-ink">No evaluation period has opened yet</h2>
            <p className="font-body text-body-md text-ink-2">
              Progress starts counting when a period opens to students.
            </p>
            <Button href="/admin/periods" icon="calendar_month">
              Evaluation periods
            </Button>
          </section>
        </main>
      </>
    );
  }

  const [rows, sections, colleges, instructors] = await Promise.all([
    progressRows(period.id),
    semesterSections(period.semesterId),
    allColleges(),
    p.view === "instructors" ? instructorProgress(period.id) : Promise.resolve([] as InstructorProgress[]),
  ]);
  const sectionCollege = new Map(sections.map((s) => [s.id, s.collegeId]));
  const college = colleges.find((c) => c.id === p.college) ?? null;
  const shown = college ? rows.filter((r) => sectionCollege.get(r.sectionId) === college.id) : rows;
  const t = tally(shown);
  const perCollege = byCollege(rows, sections, colleges);
  const perSection = bySection(shown, sections);
  const openSection = p.section ? (sections.find((s) => s.id === p.section) ?? null) : null;
  const roster = openSection ? await sectionRoster(rows, openSection.id) : [];
  const exportHref = progressHref(
    { ...p, period: period.id, view: "sections", section: null },
    {},
    "/admin/progress/reminders",
  );
  const here = { ...p, period: period.id };

  return (
    <>
      <AdminTopBar
        title="Progress"
        subtitle={`${period.label} · ${period.status === "open" ? "open" : `closed ${period.closedAt ? formatDateTime(period.closedAt) : ""}`}`}
        actions={
          <Button href={exportHref} download variant="secondary" icon="download">
            Export reminder list
          </Button>
        }
      />
      {period.status === "open" && <AutoRefresh seconds={60} />}
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <form
          method="get"
          action="/admin/progress"
          className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4"
        >
          {periods.length > 1 && (
            <Select name="period" label="Period" defaultValue={period.id} className="w-full sm:w-72">
              {periods.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({o.status})
                </option>
              ))}
            </Select>
          )}
          {periods.length <= 1 && <input type="hidden" name="period" value={period.id} />}
          <Select name="college" label="College" defaultValue={college?.id ?? ""} className="w-full sm:w-64">
            <option value="">All colleges</option>
            {perCollege.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </Select>
          {p.view !== "sections" && <input type="hidden" name="view" value={p.view} />}
          <Button type="submit" variant="secondary" icon="filter_list">
            Apply
          </Button>
          <span className="ml-auto self-center font-body text-body-sm text-ink-2">
            {period.status === "open" ? "Updates every minute." : "Final counts."}
          </span>
        </form>

        {period.status === "open" && <RemindStudents periodId={period.id} />}

        <section aria-label="Totals" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Students done"
            icon="donut_large"
            value={showPercent(t.done, t.students)}
            note={`${t.done.toLocaleString()} of ${t.students.toLocaleString()} students`}
          />
          <StatCard
            label="Still to finish"
            icon="assignment"
            value={(t.students - t.done).toLocaleString()}
            note={`${t.byStatus.not_signed_in.toLocaleString()} not signed in · ${t.byStatus.not_started.toLocaleString()} not started · ${t.byStatus.in_progress.toLocaleString()} in progress`}
          />
          <StatCard
            label="Forms submitted"
            icon="assignment_turned_in"
            value={t.formsSubmitted.toLocaleString()}
            note={`of ${t.formsDue.toLocaleString()} forms due (${showPercent(t.formsSubmitted, t.formsDue)})`}
          />
          <StatCard
            label="Marked not my class"
            icon="report_problem"
            value={t.notMine.toLocaleString()}
            note="Forms students removed; check the class lists if it's many"
          />
        </section>

        {!college && perCollege.length > 0 && (
          <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
            <h2 className="font-title text-title-lg text-ink">By college</h2>
            <ul className="flex flex-col gap-4">
              {perCollege.map((c) => (
                <li key={c.id} className="flex flex-col gap-1.5">
                  <span className="flex justify-between gap-4 font-body text-body-md">
                    <Link href={progressHref(here, { college: c.id })} className="text-ink hover:text-primary">
                      {c.code} · {c.name}
                    </Link>
                    <span className="font-mono text-mono-sm text-ink-2 tabular-nums">
                      {showPercent(c.tally.done, c.tally.students)} ({c.tally.done.toLocaleString()} /{" "}
                      {c.tally.students.toLocaleString()})
                    </span>
                  </span>
                  <Meter value={percent(c.tally.done, c.tally.students)} label={`${c.code} students done`} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <nav
          aria-label="View"
          className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-line)] sm:gap-2"
        >
          {(["sections", "instructors"] as const).map((v) => (
            <Link
              key={v}
              href={progressHref(here, { view: v, section: null })}
              aria-current={p.view === v ? "page" : undefined}
              className={cx(
                "shrink-0 border-b-2 px-3 py-2 font-label text-label-lg whitespace-nowrap",
                p.view === v ? "border-primary text-primary" : "border-transparent text-ink-2 hover:text-ink",
              )}
            >
              {v === "sections" ? "By section" : "By instructor"}
            </Link>
          ))}
        </nav>

        {p.view === "sections" ? (
          <SectionsTable rows={perSection} here={here} colleges={colleges} />
        ) : (
          <InstructorsTable rows={instructors.filter((i) => !college || i.collegeCode === college.code)} />
        )}
      </main>

      {p.section && (
        <Drawer
          title={openSection ? openSection.code : "Not found"}
          subtitle={openSection ? "Section roster · status only, never answers" : undefined}
          closeHref={progressHref(here, { section: null })}
        >
          {openSection ? (
            <Roster code={openSection.code} entries={roster} />
          ) : (
            <p className="font-body text-body-md text-ink-2">This section isn&apos;t in the period.</p>
          )}
        </Drawer>
      )}
    </>
  );
}

function SectionsTable({
  rows,
  here,
  colleges,
}: {
  rows: SectionProgress[];
  here: ProgressParams;
  colleges: { id: number; code: string }[];
}) {
  const code = new Map(colleges.map((c) => [c.id, c.code]));
  const columns: Column<SectionProgress>[] = [
    {
      key: "section",
      header: "Section",
      cell: (s) => (
        <Link
          href={progressHref(here, { section: s.id })}
          scroll={false}
          className="font-body text-body-md text-ink hover:text-primary hover:underline"
        >
          {s.code}
        </Link>
      ),
    },
    { key: "college", header: "College", cell: (s) => code.get(s.collegeId) ?? "" },
    {
      key: "done",
      header: "Students done",
      cell: (s) => (
        <span className="flex min-w-40 flex-col gap-1">
          <span className="font-mono text-mono-sm tabular-nums">
            {showPercent(s.tally.done, s.tally.students)} · {s.tally.done} / {s.tally.students}
          </span>
          <Meter value={percent(s.tally.done, s.tally.students)} label={`${s.code} students done`} />
        </span>
      ),
    },
    { key: "nsi", header: "Not signed in", numeric: true, cell: (s) => s.tally.byStatus.not_signed_in },
    { key: "ns", header: "Not started", numeric: true, cell: (s) => s.tally.byStatus.not_started },
    { key: "ip", header: "In progress", numeric: true, cell: (s) => s.tally.byStatus.in_progress },
    {
      key: "link",
      header: "Class mayor link",
      cell: (s) => <CopyButton path={mayorLink("", s.code)} label="Copy link" />,
    },
  ];
  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(s) => String(s.id)}
      caption="Sections, furthest behind first"
      empty="No students in this period's classes."
    />
  );
}

function InstructorsTable({ rows }: { rows: InstructorProgress[] }) {
  const sorted = [...rows].sort(
    (a, b) => percent(a.submitted, a.due) - percent(b.submitted, b.due) || a.name.localeCompare(b.name, "en"),
  );
  const columns: Column<InstructorProgress>[] = [
    { key: "name", header: "Instructor", className: "md:min-w-48", cell: (i) => i.name },
    { key: "college", header: "College", cell: (i) => i.collegeCode },
    { key: "classes", header: "Classes", numeric: true, cell: (i) => i.classes },
    {
      key: "forms",
      header: "Forms received",
      cell: (i) => (
        <span className="flex min-w-40 flex-col gap-1">
          <span className="font-mono text-mono-sm tabular-nums">
            {showPercent(i.submitted, i.due)} · {i.submitted} / {i.due}
          </span>
          <Meter value={percent(i.submitted, i.due)} label={`${i.name} forms received`} />
        </span>
      ),
    },
    { key: "nm", header: "Not my class", numeric: true, cell: (i) => i.notMine },
  ];
  return (
    <DataTable
      columns={columns}
      rows={sorted}
      rowKey={(i) => String(i.instructorId)}
      caption="Forms received per instructor, fewest first"
      empty="No classes in this period."
    />
  );
}

function Roster({ code, entries }: { code: string; entries: RosterEntry[] }) {
  const counts = entries.reduce<Record<RosterStatus, number>>((n, e) => ({ ...n, [e.status]: n[e.status] + 1 }), {
    not_signed_in: 0,
    not_started: 0,
    in_progress: 0,
    done: 0,
  });
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(STATUS_LABEL) as RosterStatus[]).map((s) => (
          <Badge key={s} tone={STATUS_TONE[s]}>
            {STATUS_LABEL[s]}: {counts[s]}
          </Badge>
        ))}
      </div>
      <section className="flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-4">
        <h3 className="font-title text-title-md text-ink">Link for the class mayor</h3>
        <p className="font-body text-body-sm text-ink-2">
          It opens LEAF&apos;s sign-in page with {code} shown. It doesn&apos;t sign anyone in or change any data.
        </p>
        <div className="flex items-center justify-between gap-2">
          <code className="font-mono text-mono-sm break-all text-ink">{mayorLink("", code)}</code>
          <CopyButton path={mayorLink("", code)} label="Copy link" />
        </div>
      </section>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Students in {code}</caption>
        <thead className="border-b border-line">
          <tr className="font-label text-label-md text-ink-2">
            <th className="py-2">Student</th>
            <th className="py-2">Status</th>
            <th className="py-2 text-right">Forms</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {entries.map((e) => (
            <tr key={e.id}>
              <td className="py-2">
                <span className="flex flex-col">
                  <span className="font-body text-body-md text-ink">{e.name}</span>
                  <span className="font-mono text-mono-sm text-ink-2">{e.studentId}</span>
                </span>
              </td>
              <td className="py-2">
                <Badge tone={STATUS_TONE[e.status]}>{STATUS_LABEL[e.status]}</Badge>
              </td>
              <td className="py-2 text-right font-mono text-mono-sm tabular-nums">
                {e.submitted} / {e.due}
                {e.notMine > 0 && <span className="block text-ink-2">{e.notMine} not mine</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Send a reminder to everyone with forms left (docs/plans/notifications.md): their bell, and their phone if they
 * turned reminders on. Scheduled ones go by themselves at 8 AM (the day it opens, 2 days before, closing day).
 */
async function RemindStudents({ periodId }: { periodId: number }) {
  const last = await lastReminderAt(periodId);
  const next = nextReminderAt(last, new Date());
  const phones = readVapid() !== null;
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface p-4">
      <div className="flex max-w-[720px] flex-col gap-1">
        <h2 className="font-title text-title-md text-ink">Reminders</h2>
        <p className="font-body text-body-sm text-ink-2">
          Students get reminders by themselves at 8:00 AM: when the evaluation opens, 2 days before it closes and on the
          closing day. Send one now to everyone with forms left: it shows in their bell
          {phones ? ", and on their phone if they turned reminders on" : " (phone notifications aren't set up)"}. At
          most once every {REMIND_EVERY_HOURS} hours.
          {last ? ` Last sent ${formatDateTime(last)}.` : ""}
        </p>
      </div>
      <ActionForm action={sendReminder} className="flex flex-col items-end gap-2">
        <SubmitButton
          icon="notifications_active"
          variant="secondary"
          disabled={next !== null}
          confirm="Send a reminder to every student with forms left?"
          pendingText="Sending…"
        >
          {next ? `Next reminder after ${formatDateTime(next)}` : "Send a reminder"}
        </SubmitButton>
      </ActionForm>
    </section>
  );
}
