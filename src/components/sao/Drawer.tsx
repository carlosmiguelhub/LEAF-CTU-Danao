"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Right-hand edit drawer for Records. It lives in the URL (?edit=12), so it survives a reload and the
 * back button closes it. Escape and the backdrop close it too.
 */
export function Drawer({
  title,
  subtitle,
  closeHref,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  closeHref: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push(closeHref, { scroll: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeHref, router]);

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <Link
        href={closeHref}
        scroll={false}
        aria-label="Close"
        className="absolute inset-0 bg-inverse/30"
        tabIndex={-1}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className="relative flex h-full w-full max-w-[480px] flex-col border-l border-line bg-surface"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id="drawer-title" className="font-headline text-headline-md text-ink">
              {title}
            </h2>
            {subtitle && <div className="font-body text-body-sm text-ink-2">{subtitle}</div>}
          </div>
          <Link
            href={closeHref}
            scroll={false}
            aria-label="Close"
            className="rounded p-1.5 text-ink-2 hover:bg-surface-2 hover:text-ink focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            <Icon name="close" className="text-[20px]" />
          </Link>
        </header>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}
