import type { Metadata } from "next";
import Link from "next/link";
import { VdBadge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { type Column, DataTable } from "@/components/sao/DataTable";
import { Input } from "@/components/sao/Input";
import { Notice } from "@/components/sao/Notice";
import { Pager } from "@/components/sao/Pager";
import { Select } from "@/components/sao/Select";
import { requireAdmin } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/format";
import { allColleges, countedPeriods, pickPeriod } from "@/modules/progress/server";
import { RESULTS_SORTS, instructorHref, readResultsParams, resultsHref } from "@/modules/results/params";
import { allPrograms, instructorResults } from "@/modules/results/server";
import {
  type InstructorRow,
  filterRows,
  flaggedCount,
  pageOf,
  RESULTS_PAGE_SIZE,
  sortRows,
} from "@/modules/results/table";
import { SCALE } from "@/modules/sast/instrument";
import { showMean } from "@/modules/sast/scoring";
import { AdminTopBar } from "../AdminTopBar";

export const metadata: Metadata = { title: "Results" };

/** The cut-offs as the legend shows them (docs/SPEC.md > Scoring). */
const LEGEND = ["4.20–5.00", "3.40–4.19", "2.60–3.39", "1.80–2.59", "1.00–1.79"];

/**
 * Results (results/code.html, docs/SPEC.md > Consolidated report): one row per instructor with counted forms,
 * Management, Performance, Personality and Overall. While the period is open it is a marked provisional view
 * with no PDF. Means come from src/modules/sast; this page only shows them.
 */
export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const p = readResultsParams(await searchParams);
  const periods = await countedPeriods();
  const period = pickPeriod(periods, p.period);

  if (!period) {
    return (
      <>
        <AdminTopBar title="Results" subtitle="Instructor means and ratings" />
        <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-4 p-4 sm:p-6 lg:p-8">
          <section className="flex flex-col items-start gap-3 rounded-lg border border-line bg-surface p-6">
            <h2 className="font-title text-title-lg text-ink">No evaluation period has opened yet</h2>
            <p className="font-body text-body-md text-ink-2">Results appear once students start submitting forms.</p>
            <Button href="/admin/periods" icon="calendar_month">
              Evaluation periods
            </Button>
          </section>
        </main>
      </>
    );
  }

  const [all, colleges, programs] = await Promise.all([instructorResults(period.id), allColleges(), allPrograms()]);
  const provisional = period.status === "open";
  const college = colleges.find((c) => c.id === p.college) ?? null;
  const program = programs.find((x) => x.id === p.program && (!college || x.collegeId === college.id)) ?? null;
  const here = { ...p, period: period.id, college: college?.id ?? null, program: program?.id ?? null };
  const shown = sortRows(filterRows(all, here), p.sort);
  const page = pageOf(shown, p.page);
  const offset = (page.page - 1) * RESULTS_PAGE_SIZE;

  return (
    <>
      <AdminTopBar
        title="Results"
        subtitle={`${period.label} · ${provisional ? "open, provisional" : `final, closed ${period.closedAt ? formatDateTime(period.closedAt) : ""}`}`}
        actions={
          <>
            <Button href={resultsHref(here, {}, "/admin/results/export")} download variant="secondary" icon="download">
              Export CSV
            </Button>
            {!provisional && college && (
              <Button
                href={`/admin/reports/college?period=${period.id}&college=${college.id}`}
                download
                icon="picture_as_pdf"
              >
                {college.code} PDF
              </Button>
            )}
          </>
        }
      />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-5 p-4 sm:p-6 lg:p-8">
        {provisional && (
          <Notice tone="warning">
            <strong>Provisional.</strong> This period is still open, so these means change as forms come in. They
            aren&apos;t final: PDF reports are ready once the period closes.
          </Notice>
        )}

        <section
          aria-label="Rating legend"
          className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface px-4 py-2.5 text-body-sm text-ink-2"
        >
          <span className="font-label text-label-md text-ink">Rating legend:</span>
          {SCALE.map((s, i) => (
            <span
              key={s.code}
              className={
                s.code === "S"
                  ? "rounded bg-warning-soft px-2 py-0.5 font-mono text-mono-sm text-on-warning-soft"
                  : "font-mono text-mono-sm"
              }
            >
              {LEGEND[i]} {s.label} ({s.code})
            </span>
          ))}
          <span className="font-body text-body-sm">Highlighted rows: Overall S or lower.</span>
        </section>

        <form
          method="get"
          action="/admin/results"
          className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4"
        >
          {periods.length > 1 ? (
            <Select name="period" label="Period" defaultValue={period.id} className="w-full sm:w-64">
              {periods.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} ({o.status})
                </option>
              ))}
            </Select>
          ) : (
            <input type="hidden" name="period" value={period.id} />
          )}
          <Select name="college" label="College" defaultValue={college?.id ?? ""} className="w-full sm:w-48">
            <option value="">All colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </Select>
          <Select name="program" label="Program" defaultValue={program?.id ?? ""} className="w-full sm:w-40">
            <option value="">All programs</option>
            {programs
              .filter((x) => !college || x.collegeId === college.id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.code}
                </option>
              ))}
          </Select>
          <Select name="show" label="Show" defaultValue={p.flagged ? "flagged" : ""} className="w-full sm:w-40">
            <option value="">Everyone</option>
            <option value="flagged">Flagged only</option>
          </Select>
          <Select name="sort" label="Order" defaultValue={p.sort} className="w-full sm:w-56">
            {RESULTS_SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </Select>
          <Input
            name="q"
            type="search"
            label="Search"
            icon="search"
            placeholder="Instructor name or college code"
            defaultValue={p.q}
            className="flex-1 max-sm:basis-full sm:min-w-56"
          />
          <Button type="submit" variant="secondary" icon="filter_list">
            Apply
          </Button>
        </form>

        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-label text-label-md text-ink">
              {period.label} · {college ? college.name : "All colleges"} · {program ? program.code : "All programs"}
            </span>
            <span className="font-body text-body-sm text-ink-2">
              {shown.length.toLocaleString()} instructors · {flaggedCount(shown).toLocaleString()} flagged
              {program && " · program: instructors who taught it; means include all their classes"}
            </span>
          </div>
          <DataTable
            caption="Instructor results"
            columns={columns(period.id)}
            rows={page.rows.map((r, i) => ({ ...r, no: offset + i + 1 }))}
            rowKey={(r) => String(r.instructorId)}
            highlight={(r) => r.result.flagged}
            empty={
              all.length === 0
                ? "No counted forms yet: results appear as students submit."
                : "No instructor matches these filters."
            }
          />
          <Pager
            page={page.page}
            pageSize={RESULTS_PAGE_SIZE}
            total={shown.length}
            noun="instructors"
            href={(n) => resultsHref(here, { page: n })}
          />
        </section>
      </main>
    </>
  );
}

type Numbered = InstructorRow & { no: number };

function columns(periodId: number): Column<Numbered>[] {
  const part = (i: 0 | 1 | 2, header: string): Column<Numbered> => ({
    key: `part${i + 1}`,
    header,
    numeric: true,
    cell: (r) => (
      <span className="inline-flex items-baseline gap-1.5">
        {showMean(r.result.parts[i]!.mean)}
        <span className="w-6 text-left text-mono-sm text-ink-2">{r.result.parts[i]!.vd}</span>
      </span>
    ),
  });
  return [
    { key: "no", header: "No.", numeric: true, cell: (r) => r.no, className: "w-12 text-ink-2" },
    {
      key: "name",
      header: "Instructor",
      className: "md:min-w-48",
      cell: (r) => (
        <span className="flex flex-col">
          <Link
            href={instructorHref(periodId, r.instructorId)}
            className="font-title text-title-md text-ink hover:text-primary hover:underline"
          >
            {r.name}
          </Link>
          <span className="font-label text-label-sm text-ink-2">{r.collegeCode}</span>
        </span>
      ),
    },
    part(0, "Management"),
    part(1, "Performance"),
    part(2, "Personality"),
    {
      key: "overall",
      header: "Overall",
      numeric: true,
      cell: (r) => (
        <span className="inline-flex items-center gap-2 font-semibold">
          {showMean(r.result.overall.mean)}
          <VdBadge vd={r.result.overall.vd} />
        </span>
      ),
    },
    { key: "forms", header: "Forms", numeric: true, cell: (r) => r.result.forms.toLocaleString() },
  ];
}
