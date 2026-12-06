"use client";

import { useSyncExternalStore } from "react";
import { type ThemeChoice, themeCookie, themeFromCookies } from "@/lib/theme";
import { cx } from "./cx";
import { Icon } from "./Icon";
import type { IconName } from "./icon-names";

/** Light, dark or the system's: saved in the leaf-theme cookie and applied at once (src/lib/theme.ts). */

const OPTIONS: { value: ThemeChoice; label: string; icon: IconName }[] = [
  { value: "system", label: "System", icon: "contrast" },
  { value: "light", label: "Light", icon: "light_mode" },
  { value: "dark", label: "Dark", icon: "dark_mode" },
];

const CHANGED = "leaf-theme-change";
const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
};

function choose(choice: ThemeChoice) {
  document.cookie = themeCookie(choice);
  if (choice === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = choice;
  window.dispatchEvent(new Event(CHANGED));
}

/** Each side names its colours differently (CLAUDE.md > Design), so the switch takes its side's classes. */
const LOOK = {
  student: {
    group: "rounded-full border border-outline bg-surface p-1",
    on: "bg-secondary-container text-on-secondary-container",
    off: "text-on-surface-variant hover:bg-surface-container-high",
    ring: "focus-visible:ring-primary",
  },
  sao: {
    group: "rounded border border-line bg-surface p-0.5",
    on: "bg-primary-soft text-on-primary-soft",
    off: "text-ink-2 hover:bg-surface-2 hover:text-ink",
    ring: "focus-visible:ring-primary",
  },
} as const;

export function ThemeSwitch({
  side,
  compact,
  vertical,
}: {
  side: "student" | "sao";
  /** Icons only (the SAO sidebar). */ compact?: boolean;
  /** Stacked (the collapsed SAO sidebar). */ vertical?: boolean;
}) {
  const current = useSyncExternalStore(
    subscribe,
    () => themeFromCookies(document.cookie),
    () => "system" as ThemeChoice,
  );
  const look = LOOK[side];
  return (
    <div
      role="radiogroup"
      aria-label="Appearance"
      className={cx("flex", vertical && "flex-col", compact ? "gap-0.5" : "gap-1", look.group)}
    >
      {OPTIONS.map((o) => {
        const on = current === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={compact ? o.label : undefined}
            title={compact ? `${o.label} mode` : undefined}
            onClick={() => choose(o.value)}
            className={cx(
              "duration-state-change flex flex-1 items-center justify-center gap-1.5 font-label transition-colors",
              "focus-visible:ring-2 focus-visible:outline-none",
              side === "student" ? "h-10 rounded-full text-label-lg" : "h-8 rounded-sm text-label-md",
              compact && "h-7 w-8 flex-none",
              look.ring,
              on ? look.on : look.off,
            )}
          >
            <Icon name={o.icon} className={compact ? "text-[18px]" : "text-[20px]"} />
            {!compact && <span>{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
