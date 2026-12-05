import Link from "next/link";
import { cx } from "@/components/ui/cx";

/** "Showing 1–25 of 248 instructors" with Previous / page numbers / Next (records/code.html). */
export function Pager({
  page,
  pageSize,
  total,
  noun,
  href,
}: {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  /** The URL for a page number. */
  href: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const near = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((p) => p >= 1 && p <= pages)
    .sort((a, b) => a - b);
  const btn = "rounded border border-line bg-surface px-3 py-1.5 hover:bg-surface-2";
  return (
    <footer className="flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-3">
      <span className="font-body text-body-sm text-ink-2">
        Showing {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()} {noun}
      </span>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center gap-1.5">
          {page > 1 && (
            <Link href={href(page - 1)} className={cx(btn, "font-label text-label-md text-ink-2")}>
              Previous
            </Link>
          )}
          {near.map((p, i) => (
            <span key={p} className="flex items-center gap-1.5">
              {i > 0 && p - near[i - 1]! > 1 && <span className="text-ink-2">…</span>}
              <Link
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                className={cx(
                  "rounded px-3 py-1.5 font-mono text-mono-sm",
                  p === page ? "bg-primary text-on-primary" : cx(btn, "text-ink"),
                )}
              >
                {p}
              </Link>
            </span>
          ))}
          {page < pages && (
            <Link href={href(page + 1)} className={cx(btn, "font-label text-label-md text-ink-2")}>
              Next
            </Link>
          )}
        </nav>
      )}
    </footer>
  );
}

/** Pill tabs (records/code.html "Record Categories"). */
export function PillTabs({ tabs, current }: { tabs: { key: string; label: string; href: string }[]; current: string }) {
  return (
    <nav aria-label="Record categories" className="flex flex-wrap items-center gap-2">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === current ? "page" : undefined}
          className={cx(
            "rounded-full px-3.5 py-1.5 font-label text-label-md",
            t.key === current
              ? "bg-primary text-on-primary"
              : "border border-line bg-surface text-ink-2 hover:bg-surface-2 hover:text-ink",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
