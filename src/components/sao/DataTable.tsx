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
 * danger-soft for rows with errors (imports). Below 768px each row becomes a card: one line per column, the
 * column's header on the left (data-label) and the value on the right, so a phone never scrolls sideways.
 */

/** Phones: a cell is a "header ... value" line (the header comes from data-label). */
const STACKED_CELL =
  "max-md:flex max-md:w-auto max-md:items-baseline max-md:justify-between max-md:gap-4 max-md:px-4 max-md:py-1 " +
  "max-md:text-right " +
  "max-md:before:shrink-0 max-md:before:text-left max-md:before:font-label max-md:before:text-label-md " +
  "max-md:before:text-ink-2 max-md:before:content-[attr(data-label)]";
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
      <table className="w-full border-collapse text-left max-md:block">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-line bg-surface-2 max-md:hidden">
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
        <tbody className="divide-y divide-line max-md:block">
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-5 py-10 text-center font-body text-body-md text-ink-2 max-md:block"
              >
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={cx(
                  "duration-state-change transition-colors max-md:block max-md:py-2",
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
                    data-label={c.header || undefined}
                    className={cx(
                      "px-5 py-3",
                      STACKED_CELL,
                      // No header (an Edit or Download link): on its own at the right of the card.
                      !c.header && "max-md:justify-end",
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
