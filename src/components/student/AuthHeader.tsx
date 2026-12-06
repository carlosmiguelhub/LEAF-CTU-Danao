import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";
import { CampusSeal } from "@/components/ui/CampusSeal";

/** The top of the sign-in screens: the CTU seal (or a task icon), a title and one line under it. */
export function AuthHeader({
  title,
  subtitle,
  icon,
  step,
}: {
  title: string;
  subtitle?: React.ReactNode;
  icon?: IconName;
  step?: string;
}) {
  return (
    <header className="flex flex-col items-center gap-gutter-md text-center">
      {icon ? (
        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
          <Icon name={icon} className="text-[32px]" />
        </div>
      ) : (
        <CampusSeal size={72} />
      )}
      {step && (
        <span className="rounded-full bg-secondary-container px-gutter-md py-gutter-xs font-label text-label-md text-on-secondary-container">
          {step}
        </span>
      )}
      <h1 className="font-headline text-headline-sm text-on-surface">{title}</h1>
      {subtitle && <p className="max-w-80 font-body text-body-md text-on-surface-variant">{subtitle}</p>}
    </header>
  );
}
