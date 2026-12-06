import Link from "next/link";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";

export type ActivePeriod = { label: string; status: "open" | "draft" | "closed" } | null;

const PILL: Record<"open" | "draft" | "closed", { text: string; cls: string; dot: string }> = {
  open: { text: "Open", cls: "bg-success-soft text-on-success-soft", dot: "bg-success" },
  draft: { text: "Draft", cls: "bg-surface text-ink-2 border border-line", dot: "bg-ink-2" },
  closed: { text: "Closed", cls: "bg-warning-soft text-on-warning-soft", dot: "bg-warning" },
};

export function PeriodStatusPill({ status }: { status: "open" | "draft" | "closed" }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5", PILL[status].cls)}>
      <span className={cx("h-1.5 w-1.5 rounded-full", PILL[status].dot)} />
      <span className="font-label text-label-sm">{PILL[status].text}</span>
    </span>
  );
}

/** The active period in the top bar: semester and status, linking to Evaluation Periods. */
export function PeriodBadge({ period }: { period: ActivePeriod }) {
  return (
    <Link
      href="/admin/periods"
      className="duration-state-change flex items-center gap-2.5 rounded border border-line bg-surface py-1.5 pr-3 pl-2.5 transition-colors hover:bg-surface-2"
    >
      <Icon name="calendar_month" className="text-[20px] text-ink-2" />
      <span className="flex flex-col">
        <span className="font-label text-label-sm text-ink-2 uppercase">Active period</span>
        <span className="font-label text-label-md text-ink">{period ? period.label : "No period yet"}</span>
      </span>
      {period && <PeriodStatusPill status={period.status} />}
    </Link>
  );
}
