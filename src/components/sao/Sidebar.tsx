"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CampusSeal } from "@/components/ui/CampusSeal";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { SAO_NAV_GROUPS, isActive } from "./nav";

export type SidebarAdmin = { name: string; title?: string | null };

/**
 * 240px persistent sidebar: the brand, the grouped destinations, and at the bottom the signed-in SAO with
 * Sign out. The active period sits in the top bar (PeriodBadge).
 */
export function Sidebar({
  admin,
  signOut,
  current,
}: {
  admin?: SidebarAdmin;
  /** Server action that signs the SAO out. */
  signOut?: () => Promise<void>;
  current?: string;
}) {
  const pathname = usePathname();
  const active = current ?? pathname;
  return (
    <aside className="sticky top-0 flex h-dvh w-60 shrink-0 flex-col gap-4 border-r border-line bg-surface p-4">
      <div className="flex items-center gap-3 px-2 py-1">
        <CampusSeal size={36} />
        <div className="flex flex-col">
          <span className="font-title text-title-md text-ink">LEAF SAO</span>
          <span className="font-label text-label-md text-ink-2">CTU Danao</span>
        </div>
      </div>

      <nav aria-label="Primary" className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1">
        {SAO_NAV_GROUPS.map((group) => (
          <div key={group.label ?? "home"} className="flex flex-col gap-0.5">
            {group.label && (
              <span className="mb-1 px-3 font-label text-label-sm text-ink-2 uppercase">{group.label}</span>
            )}
            {group.items.map((item) => {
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
          </div>
        ))}
      </nav>

      {admin && (
        <div className="flex flex-col gap-1 rounded-lg border border-line bg-surface-2 p-2">
          <Link
            href="/admin/settings"
            title="Your account and SAO settings"
            className="duration-state-change flex items-center gap-2.5 rounded p-1.5 transition-colors hover:bg-surface"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft font-label text-label-md text-on-primary-soft">
              {initials(admin.name)}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-label text-label-md text-ink">{admin.name}</span>
              <span className="truncate font-label text-label-sm text-ink-2">{admin.title || "SAO Admin"}</span>
            </span>
          </Link>
          <div className="flex items-center justify-between gap-2 px-1.5">
            <span className="font-label text-label-md text-ink-2">Theme</span>
            <ThemeSwitch side="sao" compact />
          </div>
          {signOut && (
            <form action={signOut}>
              <button
                type="submit"
                className="duration-state-change flex w-full items-center gap-3 rounded px-3 py-2 text-ink-2 transition-colors hover:bg-surface hover:text-ink focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <Icon name="logout" className="text-[20px]" />
                <span className="font-label text-label-lg">Sign out</span>
              </button>
            </form>
          )}
        </div>
      )}
    </aside>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
