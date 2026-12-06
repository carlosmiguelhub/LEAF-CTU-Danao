import type { Metadata } from "next";
import Link from "next/link";
import { VdBadge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { type Column, DataTable } from "@/components/sao/DataTable";
import { Select } from "@/components/sao/Select";
import { StatCard } from "@/components/sao/StatCard";
import { requireAdmin } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/format";
import { allColleges, countedPeriods } from "@/modules/progress/server";
import { type ReportDownload, reportDownloads } from "@/modules/reports/server";
import { instructorHref, readResultsParams } from "@/modules/results/params";
import { instructorResults } from "@/modules/results/server";
import { type InstructorRow, filterRows, flaggedCount } from "@/modules/results/table";
import { showMean } from "@/modules/sast/scoring";
import { AdminTopBar } from "../AdminTopBar";

export const metadata: Metadata = { title: "Reports" };

const collegePdf = (period: number, college: number) => `/admin/reports/college?period=${period}&college=${college}`;
const instructorPdf = (period: number, instructor: number) =>
  `/admin/reports/instructor?period=${period}&instructor=${instructor}`;

/**
 * Reports (reports/code.html, docs/SPEC.md > Consolidated report): the per-college SAST Consolidated Report and
 * the per-instructor report as PDFs, final results only. Each download is logged and listed here, so the SAO can
 * see which colleges were sent theirs.
 */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const p = readResultsParams(await searchParams);
  const periods = await countedPeriods();
  const closed = periods.filter((x) => x.status === "closed");
  const period = closed.find((x) => x.id === p.period) ?? closed[0] ?? null;

  if (!period) {
    const open = periods.find((x) => x.status === "open");
    return (
      <>
        <AdminTopBar title="Reports" subtitle="SAST consolidated reports for each college" />
        <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-4 p-4 sm:p-6 lg:p-8">
          <section className="flex flex-col items-start gap-3 rounded-lg border border-line bg-surface p-6">
            <h2 className="font-title text-title-lg text-ink">Reports are ready once a period closes</h2>
            <p className="font-body text-body-md text-ink-2">
              {open
                ? `${open.label} is still open. Results has a provisional view meanwhile; PDFs are final results only.`
                : "No evaluation period has closed yet."}
            </p>
            <Button
              href={open ? `/admin/results?period=${open.id}` : "/admin/periods"}
              icon={open ? "analytics" : "calendar_month"}
            >
              {open ? "Provisional results" : "Evaluation periods"}
            </Button>
          </section>
        </main>
      </>
    );
  }

  const [rows, colleges, downloads] = await Promise.all([
    instructorResults(period.id),
    allColleges(),
    reportDownloads(period.id),
  ]);
  const college = colleges.find((c) => c.id === p.college) ?? null;
  const lastSent = new Map<string, ReportDownload>();
  for (const d of downloads) if (d.kind === "college" && !lastSent.has(d.label)) lastSent.set(d.label, d);
  const perCollege = colleges.map((c) => {
    const mine = filterRows(rows, { college: c.id, program: null, flagged: false, q: "" });
    return { ...c, rows: mine, sent: lastSent.get(`${c.code} consolidated report`) ?? null };
  });

  return (
    <>
      <AdminTopBar title="Reports" subtitle={`SAST consolidated reports · ${period.label}`} />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <form
          method="get"
          action="/admin/reports"
          className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4"
        >
          {closed.length > 1 ? (
            <Select name="period" label="Period" defaultValue={period.id} className="w-full sm:w-72">
              {closed.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          ) : (
            <input type="hidden" name="period" value={period.id} />
          )}
          <Select name="college" label="College" defaultValue={college?.id ?? ""} className="w-full sm:w-80">
            <option value="">All colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary" icon="visibility">
            Show
          </Button>
          <span className="ml-auto self-center font-body text-body-sm text-ink-2">
            Long bond (8.5 × 13 in) · final results · every download is logged
          </span>
        </form>

        {college ? (
          <Preview
            periodId={period.id}
            semester={period.label}
            college={college}
            rows={perCollege.find((c) => c.id === college.id)!.rows}
          />
        ) : (
          <DataTable
            caption="Consolidated report per college"
            columns={[
              {
                key: "college",
                header: "College",
                cell: (c) => (
                  <Link
                    href={`/admin/reports?period=${period.id}&college=${c.id}`}
                    className="hover:text-primary hover:underline"
                  >
                    {c.code} · {c.name}
                  </Link>
                ),
              },
              { key: "listed", header: "Instructors", numeric: true, cell: (c) => c.rows.length },
              { key: "flagged", header: "Flagged", numeric: true, cell: (c) => flaggedCount(c.rows) },
              {
                key: "sent",
                header: "Last downloaded",
                cell: (c) =>
                  c.sent ? (
                    <span className="font-body text-body-sm text-ink-2">
                      {formatDateTime(c.sent.at)} by {c.sent.who}
                    </span>
                  ) : (
                    <span className="font-body text-body-sm text-ink-2">Not yet</span>
                  ),
              },
              {
                key: "pdf",
                header: "",
                cell: (c) =>
                  c.rows.length > 0 ? (
                    <Button
                      href={collegePdf(period.id, c.id)}
                      download
                      size="sm"
                      variant="secondary"
                      icon="picture_as_pdf"
                    >
                      PDF
                    </Button>
                  ) : (
                    <span className="font-body text-body-sm text-ink-2">No forms</span>
                  ),
              },
            ]}
            rows={perCollege}
            rowKey={(c) => String(c.id)}
          />
        )}

        <section className="flex flex-col gap-3">
          <h2 className="font-title text-title-lg text-ink">Download history</h2>
          <DataTable
            caption="Report downloads"
            columns={historyColumns}
            rows={downloads}
            rowKey={(d) => `${d.at}-${d.label}`}
            empty="No report downloaded for this period yet."
          />
        </section>
      </main>
    </>
  );
}

const historyColumns: Column<ReportDownload>[] = [
  { key: "at", header: "When", cell: (d) => formatDateTime(d.at) },
  { key: "who", header: "Who", cell: (d) => d.who },
  { key: "what", header: "Report", cell: (d) => d.label },
];

function Preview({
  periodId,
  semester,
  college,
  rows,
}: {
  periodId: number;
  semester: string;
  college: { id: number; code: string; name: string };
  rows: InstructorRow[];
}) {
  const columns: Column<InstructorRow & { no: number }>[] = [
    { key: "no", header: "No.", numeric: true, cell: (r) => r.no, className: "w-12 text-ink-2" },
    {
      key: "name",
      header: "Instructor",
      cell: (r) => (
        <Link href={instructorHref(periodId, r.instructorId)} className="hover:text-primary hover:underline">
          {r.name}
        </Link>
      ),
    },
    ...([0, 1, 2] as const).map((i): Column<InstructorRow & { no: number }> => ({
      key: `part${i}`,
      header: ["Management", "Performance", "Personality"][i]!,
      numeric: true,
      cell: (r) => `${showMean(r.result.parts[i]!.mean)} ${r.result.parts[i]!.vd}`,
    })),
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
    {
      key: "pdf",
      header: "",
      cell: (r) => (
        <Button
          href={instructorPdf(periodId, r.instructorId)}
          download
          size="sm"
          variant="ghost"
          icon="picture_as_pdf"
          aria-label={`Instructor PDF for ${r.name}`}
        />
      ),
    },
  ];
  return (
    <section className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-primary uppercase">Consolidated report preview</span>
          <h2 className="font-title text-title-lg text-ink">{college.name}</h2>
          <p className="font-body text-body-sm text-ink-2">
            Students&apos; Assessment Survey for Teachers (SAST) · {semester}
          </p>
        </div>
        {rows.length > 0 && (
          <Button href={collegePdf(periodId, college.id)} download icon="picture_as_pdf">
            Download {college.code} PDF
          </Button>
        )}
      </header>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          label="Instructors listed"
          icon="person"
          value={rows.length.toLocaleString()}
          note="With counted forms"
        />
        <StatCard
          label="Forms counted"
          icon="assignment_turned_in"
          value={rows.reduce((n, r) => n + r.result.forms, 0).toLocaleString()}
          note="Submitted and not voided"
        />
        <StatCard
          label="Flagged"
          icon="warning"
          tone="danger"
          value={flaggedCount(rows).toLocaleString()}
          note="Overall Satisfactory or lower: highlighted yellow"
        />
      </div>
      <DataTable
        caption={`${college.code} consolidated report`}
        columns={columns}
        rows={rows.map((r, i) => ({ ...r, no: i + 1 }))}
        rowKey={(r) => String(r.instructorId)}
        highlight={(r) => r.result.flagged}
        empty={`No ${college.code} instructor has counted forms in this period, so there is no report.`}
      />
    </section>
  );
}
