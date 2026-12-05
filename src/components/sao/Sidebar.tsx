"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { LeafMark } from "@/components/ui/LeafMark";
import { SAO_NAV, isActive } from "./nav";

export type ActivePeriod = { label: string; status: "open" | "draft" | "closed" } | null;

const PILL: Record<"open" | "draft" | "closed", { text: string; cls: string; dot: string }> = {
  open: { text: "Open", cls: "bg-success-soft text-on-success-soft", dot: "bg-success" },
  draft: { text: "Draft", cls: "bg-surface text-ink-2 border border-line", dot: "bg-ink-2" },
  closed: { text: "Closed", cls: "bg-warning-soft text-on-warning-soft", dot: "bg-warning" },
};

/** 240px persistent sidebar with the active-period pill (dashboard/code.html). */
export function Sidebar({ period, current }: { period: ActivePeriod; current?: string }) {
  const pathname = usePathname();
  const active = current ?? pathname;
  return (
    <aside className="sticky top-0 flex h-dvh w-60 shrink-0 flex-col justify-between border-r border-line bg-surface p-4">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 px-2 py-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <LeafMark className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-title text-title-md text-ink">LEAF SAO</span>
            <span className="font-label text-label-md text-ink-2">CTU Danao</span>
          </div>
        </div>
        <nav aria-label="Primary" className="flex flex-col gap-1">
          <span className="mb-1 px-3 font-label text-label-sm text-ink-2 uppercase">Navigate</span>
          {SAO_NAV.map((item) => {
            const on = isActive(item.href, active);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "duration-state-change flex items-center gap-3 rounded px-3 py-2 transition-colors",
                  on ? "bg-primary-soft text-on-primary-soft" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                )}
              >
                <Icon name={item.icon} className="text-[20px]" />
                <span className="font-label text-label-lg">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-ink-2 uppercase">Active period</span>
          {period && (
            <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5", PILL[period.status].cls)}>
              <span className={cx("h-1.5 w-1.5 rounded-full", PILL[period.status].dot)} />
              <span className="font-label text-label-sm">{PILL[period.status].text}</span>
            </span>
          )}
        </div>
        <span className="font-label text-label-md text-ink">{period ? period.label : "No period yet"}</span>
      </div>
    </aside>
  );
}
