import type { Metadata } from "next";
import { DataTable } from "@/components/sao/DataTable";
import { requireAdmin } from "@/lib/auth/admin";
import { db } from "@/lib/db/server";
import { formatDate } from "@/lib/format";
import { KINDS, isKind } from "@/modules/imports/kinds";
import { listSemesters } from "@/modules/periods/semesters";
import { AdminTopBar } from "../AdminTopBar";
import { ImportWizard } from "./ImportWizard";

export const metadata: Metadata = { title: "Imports" };

type Batch = {
  id: number;
  kind: string;
  file_name: string;
  report: Record<string, number> | null;
  published_at: string | null;
  created_at: string;
  admins: { display_name: string } | null;
};

const ROWS_IN = (r: Batch["report"]) => (r ? (r.created ?? 0) + (r.updated ?? 0) + (r.existing ?? 0) : 0);

export default async function ImportsPage() {
  await requireAdmin();
  const [semesters, history] = await Promise.all([
    listSemesters(),
    db()
      .from("import_batches")
      .select("id, kind, file_name, report, published_at, created_at, admins(display_name)")
      .order("created_at", { ascending: false })
      .limit(20)
      .returns<Batch[]>(),
  ]);
  if (history.error) throw new Error(`import history: ${history.error.message}`);

  return (
    <>
      <AdminTopBar title="Imports" subtitle="Load instructors, subjects, classes and students for a term" />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <ImportWizard semesters={semesters} />

        <section className="flex flex-col gap-3">
          <h3 className="font-title text-title-md text-ink">Import history</h3>
          <DataTable<Batch>
            caption="Import history"
            rows={history.data ?? []}
            rowKey={(b) => String(b.id)}
            empty="No imports yet."
            columns={[
              {
                key: "file",
                header: "File name",
                cell: (b) => <span className="font-mono text-mono-sm">{b.file_name}</span>,
              },
              { key: "kind", header: "Dataset", cell: (b) => (isKind(b.kind) ? KINDS[b.kind].label : b.kind) },
              { key: "rows", header: "Imported rows", numeric: true, cell: (b) => ROWS_IN(b.report).toLocaleString() },
              {
                key: "skipped",
                header: "Skipped",
                numeric: true,
                cell: (b) => (b.report?.skipped ?? 0).toLocaleString(),
              },
              { key: "by", header: "Imported by", cell: (b) => b.admins?.display_name ?? "—" },
              {
                key: "date",
                header: "Date",
                cell: (b) => (
                  <span className="font-mono text-mono-sm text-ink-2">
                    {formatDate(b.published_at ?? b.created_at)}
                  </span>
                ),
              },
            ]}
          />
        </section>
      </main>
    </>
  );
}
