"use client";

import { useEffect, useState } from "react";
import { PillButton } from "@/components/student/PillButton";
import { cx } from "@/components/ui/cx";
import { STUDENT_SIGN_IN } from "@/modules/landing/content";

/** Phones only: a Student sign in bar at the bottom once the hero's own buttons (`watch`, an element id) scroll away. */
export function StickySignIn({ watch }: { watch: string }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = document.getElementById(watch);
    if (!el) return;
    const seen = new IntersectionObserver(([e]) => setShown(!!e && !e.isIntersecting && e.boundingClientRect.top < 0));
    seen.observe(el);
    return () => seen.disconnect();
  }, [watch]);

  return (
    <div
      inert={!shown}
      className={cx(
        "fixed inset-x-0 bottom-0 z-20 border-t border-outline-variant/50 bg-surface px-page-margin pt-gutter-md md:hidden",
        "duration-surface-enter pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[translate,visibility] ease-surface-enter",
        shown ? "translate-y-0" : "invisible translate-y-full",
      )}
    >
      <PillButton href={STUDENT_SIGN_IN.href} icon="person" block large>
        {STUDENT_SIGN_IN.label}
      </PillButton>
    </div>
  );
}
