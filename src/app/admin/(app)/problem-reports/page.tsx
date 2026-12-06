import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/sao/ActionForm";
import { Badge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { type Column, DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { Input } from "@/components/sao/Input";
import { Pager } from "@/components/sao/Pager";
import { cx } from "@/components/ui/cx";
import { requireAdmin } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/format";
import { PROBLEMS_PAGE, type ProblemItem, getProblem, listProblems, unsolvedCount } from "@/modules/problems/server";
import { type ProblemParams, categoryLabel, problemsHref, readProblemParams } from "@/modules/problems/rules";
import { AdminTopBar } from "../AdminTopBar";
import { setSolved } from "./actions";

export const metadata: Metadata = { title: "Problem Reports" };

const SHOW: { key: ProblemParams["show"]; label: string }[] = [
  { key: "new", label: "Unsolved" },
  { key: "solved", label: "Solved" },
  { key: "all", label: "All" },
];

const from = (r: ProblemItem) =>
  r.student
    ? `${r.student.name} · ${r.student.studentId}`
    : r.typedStudentId
      ? `Signed out · typed ${r.typedStudentId}`
      : "Signed out · no Student ID";

/** Problem reports (problem_reports/code.html): students' notes to the SAO, newest first; open one to solve it. */
export default async function ProblemReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const p = readProblemParams(await searchParams);
  const [{ items, total }, unsolved, open] = await Promise.all([
    listProblems(p.show, p.q, p.page),
    unsolvedCount(),
    p.view ? getProblem(p.view) : null,
  ]);

  const columns: Column<ProblemItem>[] = [
    {
      key: "at",
      header: "Sent",
      cell: (r) => <span className="font-mono text-mono-sm whitespace-nowrap">{formatDateTime(r.createdAt)}</span>,
    },
    {
      key: "from",
      header: "From",
      cell: (r) => (
        <span className="flex flex-col">
          <span className="font-body text-body-md text-ink">{r.student?.name ?? "Signed out"}</span>
          <span className="font-mono text-mono-sm text-ink-2">
            {r.student ? `${r.student.studentId} · ${r.student.collegeCode}` : (r.typedStudentId ?? "No Student ID")}
          </span>
        </span>
      ),
    },
    { key: "about", header: "About", cell: (r) => categoryLabel(r.category) },
    {
      key: "message",
      header: "Message",
      cell: (r) => (
        <Link
          href={problemsHref(p, { view: r.id })}
          scroll={false}
          className="line-clamp-2 max-w-md text-ink hover:text-primary hover:underline"
        >
          {r.message}
        </Link>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (r) =>
        r.solvedAt ? (
          <Badge tone="success">Solved</Badge>
        ) : (
          <Badge tone="warning" dot>
            New
          </Badge>
        ),
    },
  ];

  return (
    <>
      <AdminTopBar
        title="Problem Reports"
        subtitle={unsolved === 0 ? "Nothing waiting" : `${unsolved.toLocaleString()} unsolved`}
      />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-4 p-4 sm:p-6 lg:p-8">
        <form
          method="get"
          action="/admin/problem-reports"
          role="search"
          className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4"
        >
          {p.show !== "new" && <input type="hidden" name="show" value={p.show} />}
          <Input
            name="q"
            label="Search"
            icon="search"
            defaultValue={p.q}
            placeholder="Words in the message, or a typed Student ID"
            maxLength={60}
            className="flex-1 max-sm:basis-full sm:min-w-64"
          />
          <Button type="submit" variant="secondary" icon="filter_list">
            Apply
          </Button>
        </form>

        <nav aria-label="Show" className="flex gap-2">
          {SHOW.map((s) => (
            <Link
              key={s.key}
              href={problemsHref(p, { show: s.key, view: null })}
              aria-current={p.show === s.key ? "page" : undefined}
              className={cx(
                "rounded-full border px-3 py-1 font-label text-label-md",
                p.show === s.key
                  ? "border-primary bg-primary-soft text-on-primary-soft"
                  : "border-line bg-surface text-ink-2 hover:bg-surface-2",
              )}
            >
              {s.label}
              {s.key === "new" && unsolved > 0 ? ` (${unsolved.toLocaleString()})` : ""}
            </Link>
          ))}
        </nav>

        <DataTable
          columns={columns}
          rows={items}
          rowKey={(r) => String(r.id)}
          caption="Problem reports"
          empty={p.show === "new" ? "No unsolved reports. Students send them from Report a Problem." : "No reports."}
        />
        <Pager
          page={p.page}
          pageSize={PROBLEMS_PAGE}
          total={total}
          noun="reports"
          href={(page) => problemsHref(p, { page })}
        />
      </main>

      {p.view && (
        <Drawer
          title={open ? `Report #${open.id}` : "Not found"}
          subtitle={open ? formatDateTime(open.createdAt) : undefined}
          closeHref={problemsHref(p, { view: null })}
        >
          {open ? (
            <ReportDetail r={open} />
          ) : (
            <p className="font-body text-body-md text-ink-2">This report no longer exists.</p>
          )}
        </Drawer>
      )}
    </>
  );
}

function ReportDetail({ r }: { r: ProblemItem }) {
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 font-body text-body-md">
        <dt className="font-label text-label-md text-ink-2">From</dt>
        <dd className="text-ink">{from(r)}</dd>
        {r.student && (
          <>
            <dt className="font-label text-label-md text-ink-2">College</dt>
            <dd className="text-ink">{r.student.collegeCode}</dd>
          </>
        )}
        <dt className="font-label text-label-md text-ink-2">About</dt>
        <dd className="text-ink">{categoryLabel(r.category)}</dd>
        <dt className="font-label text-label-md text-ink-2">Sent from</dt>
        <dd className="font-mono text-mono-sm break-all text-ink">{r.page}</dd>
        <dt className="font-label text-label-md text-ink-2">Status</dt>
        <dd className="text-ink">
          {r.solvedAt ? `Solved ${formatDateTime(r.solvedAt)}${r.solvedBy ? ` by ${r.solvedBy}` : ""}` : "Unsolved"}
        </dd>
      </dl>
      <section className="flex flex-col gap-2 border-t border-line pt-5">
        <h3 className="font-title text-title-md text-ink">Message</h3>
        <p className="font-body text-body-md whitespace-pre-wrap text-ink">{r.message}</p>
      </section>
      <section className="flex flex-col gap-3 border-t border-line pt-5">
        <p className="font-body text-body-sm text-ink-2">
          {r.student
            ? "Fix the student's record on Records > Students (classes, section, sign-in). The student isn't notified."
            : "Look the student up on Records > Students by the Student ID they typed, if any. The student isn't notified."}
        </p>
        <ActionForm action={setSolved} className="flex flex-col items-start gap-3">
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="solved" value={r.solvedAt ? "0" : "1"} />
          <SubmitButton
            variant={r.solvedAt ? "secondary" : "primary"}
            icon={r.solvedAt ? "refresh" : "check"}
            pendingText="Saving…"
          >
            {r.solvedAt ? "Open again" : "Mark solved"}
          </SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
