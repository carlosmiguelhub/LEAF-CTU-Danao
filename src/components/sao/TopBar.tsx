import { type ActivePeriod, PeriodBadge } from "./PeriodBadge";

/** Page header: title, subtitle, actions and the active period (the signed-in SAO is in the sidebar). */
export function TopBar({
  title,
  subtitle,
  actions,
  period,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  /** The active period; leave out to hide the badge. */
  period?: ActivePeriod;
}) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-line bg-surface px-8 py-4">
      <div className="flex min-w-0 flex-col">
        <h1 className="truncate font-headline text-headline-lg text-ink">{title}</h1>
        {subtitle && <p className="font-body text-body-sm text-ink-2">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        {actions}
        {period !== undefined && <PeriodBadge period={period} />}
      </div>
    </header>
  );
}
