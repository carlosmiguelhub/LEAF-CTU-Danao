"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";
import { cx } from "@/components/ui/cx";

const ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/forms", label: "My Forms", icon: "assignment" },
  { href: "/report", label: "Report a Problem", icon: "report_problem" },
  { href: "/profile", label: "Profile", icon: "person" },
];

/** 80px M3 navigation bar, fixed to the 390px frame (my_forms/code.html). */
export function BottomNav({ current }: { current?: string }) {
  const pathname = usePathname();
  const active = current ?? pathname;
  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 left-1/2 z-30 grid h-20 w-full max-w-[390px] -translate-x-1/2 grid-cols-3 items-center border-t border-outline-variant/50 bg-surface-container px-gutter-sm"
    >
      {ITEMS.map((item) => {
        const on = active === item.href || active.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            // Report a Problem records the page it was opened from.
            href={item.href === "/report" && !on ? `/report?from=${encodeURIComponent(active)}` : item.href}
            aria-current={on ? "page" : undefined}
            className={cx(
              "flex flex-col items-center justify-center gap-gutter-xs",
              on ? "text-on-secondary-container" : "text-on-surface-variant hover:text-on-surface",
            )}
          >
            <span
              className={cx(
                "duration-state-change flex h-8 w-16 items-center justify-center rounded-full transition-colors",
                on && "bg-secondary-container",
              )}
            >
              <Icon name={item.icon} filled={on} />
            </span>
            <span className="font-label text-label-md">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
