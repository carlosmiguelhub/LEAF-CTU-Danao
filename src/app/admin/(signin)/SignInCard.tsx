import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";
import { LeafMark } from "@/components/ui/LeafMark";

/**
 * The card every sign-in step sits in. "brand" is the centred sign-in header (admin_login);
 * "step" is the left-aligned header with an icon and a step chip (setup_2fa).
 */
export function SignInCard({
  title,
  subtitle,
  icon,
  step,
  wide,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  /** Shows the step header with this icon; without it, the centred LEAF header. */
  icon?: IconName;
  step?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cx(
        "flex w-full flex-col gap-6 rounded-xl border border-line bg-surface p-8",
        wide ? "max-w-[760px]" : "max-w-[440px]",
      )}
    >
      {icon ? (
        <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <Icon name={icon} className="text-[22px]" />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-md text-ink">{title}</h1>
              {subtitle && <div className="font-body text-body-md text-ink-2">{subtitle}</div>}
            </div>
          </div>
          {step && (
            <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 font-mono text-mono-sm text-on-primary-soft">
              {step}
            </span>
          )}
        </header>
      ) : (
        <header className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <LeafMark className="h-6 w-6" />
          </div>
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-ink">{title}</h1>
            {subtitle && <div className="font-body text-body-sm text-ink-2">{subtitle}</div>}
          </div>
        </header>
      )}
      {children}
    </div>
  );
}
