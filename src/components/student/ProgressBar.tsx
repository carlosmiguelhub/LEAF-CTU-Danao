import { cx } from "@/components/ui/cx";

/** 8px track used on stat tiles and the My forms bottom bar. */
export function ProgressBar({
  value,
  max,
  className,
  label,
}: {
  value: number;
  max: number;
  className?: string;
  label?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      className={cx("h-2 w-full overflow-hidden rounded-full bg-surface-container-highest", className)}
    >
      <div
        className="duration-surface-enter h-full rounded-full bg-primary transition-[width]"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
