import { SerwistProvider } from "@serwist/turbopack/react";

/**
 * Student side: Material 3 tokens, Roboto, phone-first. Registers the service worker (src/app/sw.ts) in
 * production, as a classic script (the bundle has no imports). It never caches pages (cacheOnNavigation off)
 * and doesn't reload on reconnect: the rating form sends its waiting answers itself.
 */
export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <SerwistProvider
      swUrl="/serwist/sw.js"
      disable={process.env.NODE_ENV !== "production"}
      cacheOnNavigation={false}
      reloadOnOnline={false}
      options={{ type: "classic" }}
    >
      <div className="theme-student min-h-dvh bg-surface font-body text-on-surface">{children}</div>
    </SerwistProvider>
  );
}
