import { cx } from "@/components/ui/cx";
import type { VdCode } from "@/modules/sast/instrument";

export type { VdCode };

/** Verbal-description colours from results/code.html. S and lower are flagged, so they get solid fills. */
const VD: Record<VdCode, { cls: string; title: string }> = {
  O: { cls: "bg-success-soft text-on-success-soft", title: "Outstanding" },
  VS: { cls: "bg-primary-soft text-on-primary-soft", title: "Very Satisfactory" },
  S: { cls: "bg-warning text-on-warning", title: "Satisfactory" },
  F: { cls: "bg-danger-soft text-on-danger-soft", title: "Fair" },
  U: { cls: "bg-danger text-on-danger", title: "Unsatisfactory" },
};

/** O / VS / S / F / U pill. */
export function VdBadge({ vd, className }: { vd: VdCode; className?: string }) {
  return (
    <span
      title={VD[vd].title}
      className={cx("rounded-full px-2.5 py-0.5 font-mono text-mono-sm", VD[vd].cls, className)}
    >
      {vd}
    </span>
  );
}

const TONES = {
  neutral: "bg-surface-2 text-ink-2 border border-line",
  primary: "bg-primary-soft text-on-primary-soft",
  success: "bg-success-soft text-on-success-soft",
  warning: "bg-warning-soft text-on-warning-soft",
  danger: "bg-danger-soft text-on-danger-soft",
};

/** General status pill with an optional dot (Open, Draft, Unsolved...). */
export function Badge({
  tone = "neutral",
  dot,
  children,
}: {
  tone?: keyof typeof TONES;
  dot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-label text-label-sm", TONES[tone])}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
