import Link from "next/link";

/** Page header: title, subtitle, actions, and the signed-in SAO (dashboard/code.html). */
export function TopBar({
  title,
  subtitle,
  actions,
  admin,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  admin?: { name: string };
}) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-line bg-surface px-8 py-4">
      <div className="flex min-w-0 flex-col">
        <h1 className="truncate font-headline text-headline-lg text-ink">{title}</h1>
        {subtitle && <p className="font-body text-body-sm text-ink-2">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">
        {actions}
        {admin && (
          <Link
            href="/admin/settings"
            className="duration-state-change flex items-center gap-2.5 rounded border border-line bg-surface py-1.5 pr-3 pl-2 transition-colors hover:bg-surface-2"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft font-label text-label-md text-on-primary-soft">
              {initials(admin.name)}
            </span>
            <span className="flex flex-col">
              <span className="font-label text-label-md text-ink">{admin.name}</span>
              <span className="font-label text-label-sm text-ink-2">SAO Admin</span>
            </span>
          </Link>
        )}
      </div>
    </header>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
