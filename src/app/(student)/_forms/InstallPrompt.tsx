"use client";

import { useSyncExternalStore } from "react";
import { PillButton } from "@/components/student/PillButton";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { IOS_TIP_KEY, type InstallMode, installMode } from "@/modules/pwa/install";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// Chrome may fire beforeinstallprompt before React hydrates, so it is caught as soon as this module loads.
let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // LEAF shows its own button instead of Chrome's mini-infobar
    deferred = e as PromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function tipDismissed(): boolean {
  try {
    return localStorage.getItem(IOS_TIP_KEY) === "1";
  } catch {
    return false; // storage blocked: show the tip; it just won't stay dismissed
  }
}

/** What to show on this device, read fresh each time something changes. */
function currentMode(): InstallMode {
  return installMode({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    canPrompt: deferred !== null,
    tipDismissed: tipDismissed(),
  });
}

/**
 * "Install app" on Android/Chrome; a one-time "Share, then Add to Home Screen" tip on iPhone; nothing once
 * installed. `compact` is the chip under the sign-in form; the default is the Profile card. `buttonOnly` leaves
 * out the iPhone tip, for the landing page, which already spells out the steps.
 */
export function InstallPrompt({ compact, buttonOnly }: { compact?: boolean; buttonOnly?: boolean }) {
  // "none" on the server, so nothing flashes before the browser says what it can do.
  const mode = useSyncExternalStore(subscribe, currentMode, () => "none" as const);

  async function install() {
    const e = deferred;
    if (!e) return;
    await e.prompt();
    await e.userChoice;
    deferred = null; // a prompt can be used once
    notify();
  }

  function dismissTip() {
    try {
      localStorage.setItem(IOS_TIP_KEY, "1");
    } catch {
      // ignore
    }
    notify();
  }

  if (mode === "prompt") {
    return compact ? (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-gutter-xs self-center rounded-full border border-outline-variant/60 bg-surface-container px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface-variant hover:bg-surface-container-high"
      >
        <Icon name="install_mobile" className="text-[18px] text-primary" />
        Install LEAF on your phone for quick access
      </button>
    ) : (
      <PillButton variant="tonal" icon="install_mobile" block large onClick={install}>
        Install app
      </PillButton>
    );
  }

  if (mode === "ios-tip" && !buttonOnly) {
    return (
      <div
        role="note"
        className={cx(
          "flex items-start gap-gutter-sm rounded-md border border-outline-variant/60 bg-surface-container p-gutter-md",
          compact && "self-center",
        )}
      >
        <Icon name="install_mobile" className="mt-px shrink-0 text-[20px] text-primary" />
        <p className="min-w-0 flex-1 font-body text-body-sm text-on-surface-variant">
          Install LEAF: tap <Icon name="ios_share" className="align-text-bottom text-[18px]" />{" "}
          <strong className="font-label text-label-md text-on-surface">Share</strong>, then{" "}
          <strong className="font-label text-label-md text-on-surface">Add to Home Screen</strong>.
        </p>
        <button
          type="button"
          onClick={dismissTip}
          aria-label="Dismiss the install tip"
          className="-m-gutter-xs flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
        >
          <Icon name="close" className="text-[18px]" />
        </button>
      </div>
    );
  }

  return null;
}
