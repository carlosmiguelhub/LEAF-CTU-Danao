import type { Metadata } from "next";
import { PillButton } from "@/components/student/PillButton";
import { StudentFrame } from "@/components/student/StudentFrame";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = { title: "Offline" };

/**
 * Shown by the service worker when a student page can't load (docs/SPEC.md > Installable PWA). Static, kept
 * on the phone at install, and works without JavaScript.
 */
export default function OfflinePage() {
  return (
    <StudentFrame>
      <main className="flex min-h-dvh flex-col items-center justify-center gap-gutter-md px-page-margin text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-secondary-container text-on-secondary-container">
          <Icon name="wifi_off" className="text-[32px]" />
        </div>
        <h1 className="font-headline text-headline-sm text-on-surface">You&apos;re offline</h1>
        <p className="max-w-80 font-body text-body-md text-on-surface-variant">
          Your answers are saved on this phone and will be sent when you&apos;re back online.
        </p>
        <PillButton href="/forms" large icon="refresh">
          Try again
        </PillButton>
      </main>
    </StudentFrame>
  );
}
