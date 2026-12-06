"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { CampusSeal } from "@/components/ui/CampusSeal";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { SAO_NAV_GROUPS, isActive } from "./nav";

export type SidebarAdmin = { name: string; title?: string | null };

const FOCUS = "focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none";

/**
 * The SAO sidebar: the brand, the grouped destinations, and at the bottom the signed-in SAO with Theme and Sign
 * out. The active period sits in the top bar (PeriodBadge).
 *
 * - From 1024px (lg) it sits beside the page: 240px, or a 72px icon rail when `collapsed` (labels stay for
 *   screen readers, and show as tooltips).
 * - Below that it is a slide-in menu (`menuOpen`), hidden from view, keyboard and screen readers when closed.
 * - `embedded` (the component gallery) always shows it in place, expanded.
 */
export function Sidebar({
  admin,
  signOut,
  current,
  collapsed = false,
  onToggleCollapsed,
  menuOpen = false,
  onCloseMenu,
  embedded = false,
}: {
  admin?: SidebarAdmin;
  /** Server action that signs the SAO out. */
  signOut?: () => Promise<void>;
  current?: string;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  menuOpen?: boolean;
  onCloseMenu?: () => void;
  embedded?: boolean;
}) {
  const pathname = usePathname();
  const active = current ?? pathname;
  const closeRef = useRef<HTMLButtonElement>(null);
  // Icons only: wide screens with the rail collapsed (never the slide-in menu, never the gallery).
  const rail = collapsed && !embedded;
  /** Hidden in the rail, shown otherwise. */
  const label = rail ? "lg:sr-only" : "";

  useEffect(() => {
    if (menuOpen) closeRef.current?.focus();
  }, [menuOpen]);

  return (
    <aside
      id="sao-sidebar"
      aria-label="SAO menu"
      className={cx(
        "flex h-dvh shrink-0 flex-col gap-4 border-r border-line bg-surface p-4",
        embedded
          ? "w-60"
          : cx(
              // Small screens: a slide-in menu over the page.
              "fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] shadow-lg duration-200 ease-out",
              // Visible at once when opening (so focus can move in); hidden only after sliding out when closing.
              menuOpen
                ? "visible translate-x-0 transition-[translate]"
                : "invisible -translate-x-full transition-[translate,visibility]",
              // Wide screens: in place beside the page, 240px or the 72px rail.
              "lg:visible lg:sticky lg:top-0 lg:z-auto lg:max-w-none lg:translate-x-0 lg:shadow-none lg:transition-[width]",
              rail ? "lg:w-[72px] lg:px-3" : "lg:w-60",
            ),
      )}
    >
      <div className={cx("flex items-center gap-3 px-2 py-1", rail && "lg:flex-col lg:gap-2 lg:px-0")}>
        <CampusSeal size={36} />
        <div className={cx("flex min-w-0 flex-1 flex-col", label)}>
          <span className="font-title text-title-md text-ink">LEAF SAO</span>
          <span className="font-label text-label-md text-ink-2">CTU Danao</span>
        </div>
        {!embedded && (
          <>
            <button
              ref={closeRef}
              type="button"
              onClick={onCloseMenu}
              aria-label="Close menu"
              className={cx(
                "duration-state-change flex h-9 w-9 items-center justify-center rounded text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink lg:hidden",
                FOCUS,
              )}
            >
              <Icon name="close" className="text-[22px]" />
            </button>
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!rail}
              aria-controls="sao-sidebar"
              title={rail ? "Expand sidebar" : "Collapse sidebar"}
              className={cx(
                "duration-state-change hidden h-9 w-9 items-center justify-center rounded text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink lg:flex",
                FOCUS,
              )}
            >
              <Icon name={rail ? "left_panel_open" : "left_panel_close"} className="text-[20px]" />
            </button>
          </>
        )}
      </div>

      <nav aria-label="Primary" className="-mx-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-1">
        {SAO_NAV_GROUPS.map((group) => (
          <div key={group.label ?? "home"} className="flex flex-col gap-0.5">
            {group.label && (
              <>
                <span className={cx("mb-1 px-3 font-label text-label-sm text-ink-2 uppercase", label)}>
                  {group.label}
                </span>
                {rail && <span aria-hidden className="mx-2 mb-1 hidden h-px bg-line lg:block" />}
              </>
            )}
            {group.items.map((item) => {
              const on = isActive(item.href, active);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onCloseMenu}
                  aria-current={on ? "page" : undefined}
                  title={rail ? item.label : undefined}
                  className={cx(
                    "duration-state-change flex items-center gap-3 rounded px-3 py-2 transition-colors",
                    rail && "lg:justify-center lg:px-0",
                    on ? "bg-primary-soft text-on-primary-soft" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
                    FOCUS,
                  )}
                >
                  <Icon name={item.icon} className="text-[20px]" />
                  <span className={cx("font-label text-label-lg", label)}>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {admin && (
        <div className={cx("flex flex-col gap-1 rounded-lg border border-line bg-surface-2 p-2", rail && "lg:p-1")}>
          <Link
            href="/admin/settings"
            onClick={onCloseMenu}
            title={rail ? `${admin.name} · your account and SAO settings` : "Your account and SAO settings"}
            className={cx(
              "duration-state-change flex items-center gap-2.5 rounded p-1.5 transition-colors hover:bg-surface",
              rail && "lg:justify-center",
              FOCUS,
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft font-label text-label-md text-on-primary-soft">
              {initials(admin.name)}
            </span>
            <span className={cx("flex min-w-0 flex-col", label)}>
              <span className="truncate font-label text-label-md text-ink">{admin.name}</span>
              <span className="truncate font-label text-label-sm text-ink-2">{admin.title || "SAO Admin"}</span>
            </span>
          </Link>
          <div className={cx("flex items-center justify-between gap-2 px-1.5", rail && "lg:hidden")}>
            <span className="font-label text-label-md text-ink-2">Theme</span>
            <ThemeSwitch side="sao" compact />
          </div>
          {rail && (
            <div className="hidden justify-center lg:flex">
              <ThemeSwitch side="sao" compact vertical />
            </div>
          )}
          {signOut && (
            <form action={signOut}>
              <button
                type="submit"
                title={rail ? "Sign out" : undefined}
                className={cx(
                  "duration-state-change flex w-full items-center gap-3 rounded px-3 py-2 text-ink-2 transition-colors hover:bg-surface hover:text-ink",
                  rail && "lg:justify-center lg:px-0",
                  FOCUS,
                )}
              >
                <Icon name="logout" className="text-[20px]" />
                <span className={cx("font-label text-label-lg", label)}>Sign out</span>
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
