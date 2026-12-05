import { cx } from "@/components/ui/cx";

export type Column<T> = {
  key: string;
  header: string;
  /** Numbers right-aligned in mono. */
  numeric?: boolean;
  cell: (row: T) => React.ReactNode;
  className?: string;
};

/**
 * Hairline table from results/code.html. `highlight` marks a row: warning-soft for flagged instructors,
 * danger-soft for rows with errors (imports).
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  highlight,
  highlightTone = "warning",
  empty = "Nothing to show yet.",
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  highlight?: (row: T) => boolean;
  highlightTone?: "warning" | "danger";
  empty?: string;
  caption?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full border-collapse text-left">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-line bg-surface-2">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cx("px-5 py-3 font-label text-label-md text-ink-2", c.numeric && "text-right")}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-5 py-10 text-center font-body text-body-md text-ink-2">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={cx(
                  "duration-state-change transition-colors",
                  highlight?.(row)
                    ? highlightTone === "danger"
                      ? "bg-danger-soft"
                      : "bg-warning-soft"
                    : "hover:bg-surface-2",
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cx(
                      "px-5 py-3",
                      c.numeric
                        ? "text-right font-mono text-mono-md text-ink tabular-nums"
                        : "font-body text-body-md text-ink",
                      c.className,
                    )}
                  >
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
