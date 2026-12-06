import { NavMenuButton } from "./AdminShell";
import { type ActivePeriod, PeriodBadge } from "./PeriodBadge";

/**
 * Page header: ☰ (below 1024px), title, subtitle, actions and the active period (the signed-in SAO is in the
 * sidebar). When the title and the right-hand side don't fit on one line, the right-hand side wraps below.
 */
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
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line bg-surface px-4 py-3 sm:px-6 lg:px-8 lg:py-4">
      <div className="flex min-w-[min(100%,16rem)] flex-1 items-center gap-2">
        <NavMenuButton />
        <div className="flex min-w-0 flex-col">
          <h1 className="font-headline text-headline-sm text-ink sm:text-headline-lg">{title}</h1>
          {subtitle && <p className="font-body text-body-sm text-ink-2">{subtitle}</p>}
        </div>
      </div>
      {(actions || period !== undefined) && (
        <div className="flex flex-wrap items-center gap-3">
          {actions}
          {period !== undefined && <PeriodBadge period={period} />}
        </div>
      )}
    </header>
  );
}
