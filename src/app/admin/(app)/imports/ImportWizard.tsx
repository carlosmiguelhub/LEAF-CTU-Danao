"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { Button } from "@/components/sao/Button";
import { DataTable } from "@/components/sao/DataTable";
import { Notice } from "@/components/sao/Notice";
import { Select } from "@/components/sao/Select";
import { Chip } from "@/components/sao/StatCard";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { KINDS, KIND_KEYS, type KindKey } from "@/modules/imports/kinds";
import type { CheckResult } from "@/modules/imports/server";
import { templateCsv, templateFileName } from "@/modules/imports/templates";
import { type SheetResult, validateSheet } from "@/modules/imports/validate";
import { checkImportAction, publishImportAction } from "./actions";

type Semester = { id: number; label: string; isCurrent: boolean };
type Staged = { name: string; sheet: SheetResult<unknown> };
type PreviewRow = { row: number; cells: Record<string, string>; errors: string[] };

/** How many rows the preview lists: every error up to this, then a few valid ones. */
const PREVIEW_ERRORS = 100;
const PREVIEW_VALID = 10;

const REPORT_LABELS: Record<string, string> = {
  created: "added",
  updated: "updated",
  existing: "already there",
  moved: "moved to a new section",
  irregular: "irregular (no section)",
  new_sections: "new sections",
  skipped: "skipped",
};

function download(kind: KindKey) {
  const url = URL.createObjectURL(new Blob([templateCsv(kind)], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: templateFileName(kind) });
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Imports (imports/code.html): choose the dataset and term, drop a CSV/XLSX, see every row checked in the
 * browser, check against the records on the server ("same one?" questions), then publish the valid rows.
 */
export function ImportWizard({ semesters }: { semesters: Semester[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<KindKey>("instructors");
  const [semesterId, setSemesterId] = useState(semesters.find((s) => s.isCurrent)?.id ?? semesters[0]?.id ?? 0);
  const [staged, setStaged] = useState<Staged | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [answers, setAnswers] = useState<Record<number, number | "new">>({});
  const [message, setMessage] = useState<{ tone: "danger" | "info"; text: string } | null>(null);
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [pending, start] = useTransition();
  const k = KINDS[kind];

  const reset = () => {
    setStaged(null);
    setCheck(null);
    setAnswers({});
    setMessage(null);
    setFileError(null);
    if (input.current) input.current.value = "";
  };

  async function readFile(file: File) {
    reset();
    setReport(null);
    const { MAX_FILE_BYTES, readTable } = await import("@/modules/imports/sheet"); // SheetJS loads only when needed
    if (!/\.(csv|xlsx|xls)$/i.test(file.name)) return setFileError("Choose a .csv or .xlsx file.");
    if (file.size > MAX_FILE_BYTES) return setFileError("That file is over 25 MB. Split it into smaller files.");
    try {
      const table = readTable(await file.arrayBuffer(), file.name);
      setStaged({ name: file.name, sheet: validateSheet(kind, table) });
    } catch {
      setFileError("That file couldn't be read. Save it as .xlsx or CSV (UTF-8) and try again.");
    }
  }

  // Server errors replace the browser's once a check has run (the server re-checks every row).
  const preview = useMemo((): PreviewRow[] => {
    if (!staged) return [];
    const serverErrors = check ? new Map(check.errors.map((e) => [e.row, e.messages])) : null;
    const rows = staged.sheet.rows.map((r) => ({
      row: r.row,
      cells: r.cells,
      errors: serverErrors ? (serverErrors.get(r.row) ?? []) : r.ok ? [] : r.errors,
    }));
    const bad = rows.filter((r) => r.errors.length).slice(0, PREVIEW_ERRORS);
    const good = rows.filter((r) => !r.errors.length).slice(0, PREVIEW_VALID);
    return [...bad, ...good];
  }, [staged, check]);

  const sheet = staged?.sheet;
  const flagged = check ? check.errors.length : (sheet?.invalid ?? 0);
  const total = sheet?.rows.length ?? 0;
  const unanswered = check ? check.questions.filter((q) => answers[q.row] === undefined).length : 0;
  const payload = () => ({
    kind,
    semesterId,
    fileName: staged!.name,
    rows: staged!.sheet.rows.map((r) => ({ row: r.row, cells: r.cells })),
    answers,
  });

  const runCheck = () =>
    start(async () => {
      setMessage(null);
      const res = await checkImportAction(payload());
      if (!res.ok) return setMessage({ tone: "danger", text: res.message });
      setCheck(res.check);
    });

  const publish = () =>
    start(async () => {
      setMessage(null);
      const res = await publishImportAction(payload());
      if (!res.ok) {
        if (res.check) setCheck(res.check);
        return setMessage({ tone: "danger", text: res.message });
      }
      setReport(res.report);
      reset();
      router.refresh();
    });

  // Rows waiting on a "same one?" answer aren't in check.ready; each answer adds its row back.
  const ready = check ? check.ready + (check.questions.length - unanswered) : 0;

  return (
    <>
      {/* 1. Dataset configuration */}
      <section className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-6">
        <header className="flex items-center justify-between">
          <h2 className="font-title text-title-lg text-ink">Dataset configuration</h2>
          <span className="font-label text-label-md text-ink-2">CSV / XLSX supported</span>
        </header>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Select
            label="Dataset type"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as KindKey);
              reset();
            }}
            hint={k.description}
          >
            {KIND_KEYS.map((key) => (
              <option key={key} value={key}>
                {KINDS[key].label}
              </option>
            ))}
          </Select>
          <Select
            label="Academic term"
            value={semesterId}
            onChange={(e) => {
              setSemesterId(Number(e.target.value));
              setCheck(null);
            }}
            hint={
              k.perSemester
                ? "Sections and classes are saved under this term."
                : "Instructors and subjects aren't tied to a term."
            }
          >
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
                {s.isCurrent ? " (current)" : ""}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-label text-label-md text-ink-2">Columns:</span>
          {k.columns.map((c) => (
            <span
              key={c.key}
              title={c.note}
              className={cx(
                "rounded-full px-2.5 py-0.5 font-label text-label-sm",
                c.required ? "bg-primary-soft text-on-primary-soft" : "border border-line bg-surface-2 text-ink-2",
              )}
            >
              {c.label}
              {c.required ? "" : " (optional)"}
            </span>
          ))}
        </div>
      </section>

      {/* 2. Drop zone */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) void readFile(file);
        }}
        className={cx(
          "duration-state-change flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed bg-surface p-8 text-center transition-colors",
          "focus-within:border-primary hover:border-primary",
          dragging ? "border-primary bg-primary-soft" : "border-line",
        )}
      >
        <input
          ref={input}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void readFile(file);
          }}
        />
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Icon name="cloud_upload" className="text-[24px]" />
        </span>
        <span className="flex flex-col gap-1">
          <span className="font-title text-title-md text-ink">Drop a CSV or Excel file here, or browse</span>
          <span className="font-body text-body-sm text-ink-2">
            .csv and .xlsx up to 25 MB, first sheet only. The file is read on this computer.
            {staged && (
              <>
                {" "}
                · Staged file: <span className="font-mono text-ink">{staged.name}</span>
              </>
            )}
          </span>
        </span>
      </label>

      {fileError && <Notice tone="danger">{fileError}</Notice>}
      {report && (
        <Notice tone="info">
          Import saved:{" "}
          {Object.entries(REPORT_LABELS)
            .filter(([key]) => typeof report[key] === "number" && (report[key] as number) > 0)
            .map(([key, label]) => `${report[key] as number} ${label}`)
            .join(" · ") || "nothing changed"}
          .
        </Notice>
      )}

      {sheet && sheet.fileErrors.length > 0 && (
        <Notice tone="danger">{sheet.fileErrors.join(" ")} Download the template to see the expected columns.</Notice>
      )}

      {/* 3. Validation preview */}
      {sheet && sheet.fileErrors.length === 0 && (
        <section className="flex flex-col gap-3">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h3 className="font-title text-title-md text-ink">
                {check ? "Checked against the records" : "Validation preview"}
              </h3>
              <Chip tone={flagged ? "danger" : "success"}>
                {flagged ? `${flagged} row error${flagged === 1 ? "" : "s"}` : "no errors"}
              </Chip>
            </div>
            <span className="font-mono text-mono-sm text-ink-2">
              {(total - flagged).toLocaleString()} valid · {flagged.toLocaleString()} flagged
            </span>
          </header>
          {sheet.ignoredColumns.length > 0 && (
            <p className="font-body text-body-sm text-ink-2">Ignored columns: {sheet.ignoredColumns.join(", ")}</p>
          )}
          <DataTable<PreviewRow>
            caption="Rows read from the file"
            rows={preview}
            rowKey={(r) => String(r.row)}
            highlight={(r) => r.errors.length > 0}
            highlightTone="danger"
            columns={[
              {
                key: "row",
                header: "Row",
                cell: (r) => <span className="font-mono text-mono-sm text-ink-2">{r.row}</span>,
              },
              ...[0, 1, 2].map((i) => ({
                key: `c${i}`,
                header: previewHeader(kind, i),
                cell: (r: PreviewRow) => k.preview(r.cells)[i] || "—",
              })),
              {
                key: "status",
                header: "Validation status",
                cell: (r) =>
                  r.errors.length ? (
                    <span className="font-body text-body-sm text-on-danger-soft">{r.errors.join(" · ")}</span>
                  ) : (
                    <Chip tone="success">Valid</Chip>
                  ),
              },
            ]}
          />
          {total > preview.length && (
            <p className="font-body text-body-sm text-ink-2">
              Showing {preview.length} of {total.toLocaleString()} rows: every error first, then a sample of valid rows.
            </p>
          )}
        </section>
      )}

      {/* 4. Same one? */}
      {check && check.questions.length > 0 && (
        <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
          <header className="flex flex-col gap-1">
            <h3 className="font-title text-title-md text-ink">Same one?</h3>
            <p className="font-body text-body-sm text-ink-2">
              These rows look like records LEAF already has. Choose the match, or keep them as new.
            </p>
          </header>
          <ol className="flex flex-col divide-y divide-line">
            {check.questions.map((q) => (
              <li key={q.row} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <span className="font-body text-body-md text-ink">
                  <span className="font-mono text-mono-sm text-ink-2">Row {q.row}</span> · {q.incoming}
                </span>
                <div className="flex flex-wrap gap-x-6 gap-y-2" role="radiogroup" aria-label={`Row ${q.row}`}>
                  {q.candidates.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 font-body text-body-sm text-ink">
                      <input
                        type="radio"
                        name={`q-${q.row}`}
                        checked={answers[q.row] === c.id}
                        onChange={() => setAnswers((a) => ({ ...a, [q.row]: c.id }))}
                        className="accent-primary"
                      />
                      Same as {c.label}
                    </label>
                  ))}
                  <label className="flex items-center gap-2 font-body text-body-sm text-ink">
                    <input
                      type="radio"
                      name={`q-${q.row}`}
                      checked={answers[q.row] === "new"}
                      onChange={() => setAnswers((a) => ({ ...a, [q.row]: "new" }))}
                      className="accent-primary"
                    />
                    No, add as new
                  </label>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {/* 5. Action bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface px-4 py-4 sm:px-6">
        <span className="font-mono text-mono-md text-ink-2">
          {staged ? `${total.toLocaleString()} records staged` : "No file staged"}
        </span>
        <div className="flex flex-col gap-3 max-sm:w-full sm:flex-row sm:items-center">
          <Button variant="secondary" icon="download" onClick={() => download(kind)}>
            Download {k.label.toLowerCase()} template
          </Button>
          {staged && (
            <Button variant="ghost" onClick={reset}>
              Clear
            </Button>
          )}
          {!check ? (
            <Button
              disabled={!staged || !sheet || sheet.fileErrors.length > 0 || sheet.valid === 0 || pending}
              onClick={runCheck}
            >
              {pending ? "Checking…" : "Check against records"}
            </Button>
          ) : (
            <Button disabled={pending || unanswered > 0 || ready === 0} onClick={publish}>
              {pending
                ? "Importing…"
                : unanswered > 0
                  ? `Answer ${unanswered} question${unanswered === 1 ? "" : "s"}`
                  : `Start import · ${ready.toLocaleString()} rows`}
            </Button>
          )}
        </div>
      </section>
    </>
  );
}

const PREVIEW_HEADERS: Record<KindKey, [string, string, string]> = {
  instructors: ["College", "Name", "Rank"],
  subjects: ["Course code", "Title", "College"],
  classes: ["Section", "Course code", "Instructor"],
  students: ["Student ID", "Name", "Section / program"],
  enrolments: ["Student ID", "Course code", "Class section"],
};
const previewHeader = (kind: KindKey, i: number) => PREVIEW_HEADERS[kind][i]!;
