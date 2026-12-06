import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, FormSelect, SubmitButton } from "@/components/sao/ActionForm";
import { Badge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { DataTable } from "@/components/sao/DataTable";
import { requireAdmin } from "@/lib/auth/admin";
import { formatDate } from "@/lib/format";
import type { PeriodStatus } from "@/modules/periods/label";
import { type PeriodItem, closeDuePeriods, listPeriods } from "@/modules/periods/queries";
import { listSemesters } from "@/modules/periods/semesters";
import { drawerTarget } from "@/modules/records/params";
import { collegeOptions } from "@/modules/records/queries";
import { AdminTopBar } from "../AdminTopBar";
import { setCurrentSemester } from "./actions";
import { PeriodDrawer } from "./PeriodDrawer";
import { STATUS } from "./status";

export const metadata: Metadata = { title: "Evaluation Periods" };

const CONTROL: Record<PeriodStatus, string> = {
  draft: "Review & open",
  open: "Manage",
  closed: "View",
  cancelled: "View",
};

/** "Aug 10, 2026 – Dec 18, 2026"; an open end reads "until closed". */
function dates(p: PeriodItem) {
  const from = p.opensAt ? formatDate(p.opensAt) : "When opened";
  const to = p.closedAt ? formatDate(p.closedAt) : p.closesAt ? formatDate(p.closesAt) : "until closed";
  return `${from} – ${to}`;
}

export default async function PeriodsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const edit = (await searchParams).edit;
  const target = drawerTarget(typeof edit === "string" ? edit : null);
  await closeDuePeriods();
  const [periods, semesters, colleges] = await Promise.all([listPeriods(), listSemesters(), collegeOptions()]);
  const current = semesters.find((s) => s.isCurrent);
  const open = periods.find((p) => p.status === "open");
  const selected = typeof target === "number" ? (periods.find((p) => p.id === target) ?? null) : null;

  return (
    <>
      <AdminTopBar
        title="Evaluation Periods"
        subtitle={open ? `${open.label} is open` : "No period is open"}
        actions={
          <Button icon="add" href="/admin/periods?edit=new">
            Create period
          </Button>
        }
      />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <section className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-line bg-surface p-5">
          <div className="flex flex-col gap-1">
            <h3 className="font-title text-title-md text-ink">Current semester</h3>
            <p className="max-w-xl font-body text-body-sm text-ink-2">
              {current ? current.label : "None chosen yet"}. Records and imports start on the current semester. A
              period&apos;s semester is created with the period.
            </p>
          </div>
          {semesters.length > 0 && (
            <ActionForm action={setCurrentSemester} className="flex flex-wrap items-end gap-3">
              <FormSelect name="semester" label="Change to" defaultValue={current?.id ?? ""} className="w-full sm:w-72">
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </FormSelect>
              <SubmitButton variant="secondary">Set as current</SubmitButton>
            </ActionForm>
          )}
        </section>

        <DataTable<PeriodItem>
          caption="Evaluation periods"
          rows={periods}
          rowKey={(p) => String(p.id)}
          empty="No periods yet. Create one for the semester, choose its colleges, then open it."
          columns={[
            {
              key: "name",
              header: "Period",
              cell: (p) => (
                <span className="flex flex-col">
                  <span className={p.status === "cancelled" ? "text-ink-2 line-through" : undefined}>{p.label}</span>
                  {p.isCurrentSemester && <span className="font-body text-body-sm text-ink-2">Current semester</span>}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              cell: (p) => (
                <Badge tone={STATUS[p.status].tone} dot={p.status === "open"}>
                  {STATUS[p.status].label}
                </Badge>
              ),
            },
            {
              key: "colleges",
              header: "Colleges",
              cell: (p) => (
                <span className="font-mono text-mono-sm">{p.colleges.map((c) => c.code).join(", ") || "—"}</span>
              ),
            },
            {
              key: "classes",
              header: "Classes",
              numeric: true,
              cell: (p) =>
                p.status === "cancelled" ? (
                  "—"
                ) : (
                  <span title={p.status === "draft" ? "Would be rated if opened now" : undefined}>
                    {p.classes.toLocaleString()}
                    {p.status === "draft" && <span className="font-body text-body-sm text-ink-2"> would be rated</span>}
                  </span>
                ),
            },
            {
              key: "forms",
              header: "Forms submitted",
              numeric: true,
              cell: (p) => (p.status === "open" || p.status === "closed" ? p.submitted.toLocaleString() : "—"),
            },
            {
              key: "dates",
              header: "Dates",
              cell: (p) => <span className="font-mono text-mono-sm text-ink-2">{dates(p)}</span>,
            },
            {
              key: "control",
              header: "",
              className: "text-right",
              cell: (p) => (
                <Link
                  href={`/admin/periods?edit=${p.id}`}
                  scroll={false}
                  className="rounded border border-line bg-surface px-3 py-1.5 font-label text-label-md text-ink hover:bg-surface-2"
                >
                  {CONTROL[p.status]}
                </Link>
              ),
            },
          ]}
        />
      </main>
      {target !== null && (
        <PeriodDrawer
          key={String(target)}
          period={target === "new" ? null : selected}
          isNew={target === "new"}
          colleges={colleges}
          defaultYear={current?.label.match(/\d{4}-\d{4}/)?.[0]}
          openPeriod={open && open.id !== target ? open.label : null}
        />
      )}
    </>
  );
}
