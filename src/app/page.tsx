import Link from "next/link";
import { LeafMark } from "@/components/ui/LeafMark";

/** Placeholder until student sign-in (Phase 6) takes over "/". */
export default function Home() {
  return (
    <main className="theme-student flex min-h-dvh flex-col items-center justify-center gap-gutter-lg bg-surface p-page-margin text-center font-body text-on-surface">
      <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
        <LeafMark className="h-9 w-9" />
      </div>
      <h1 className="font-headline text-headline-sm">LEAF</h1>
      <p className="max-w-xs text-body-md text-on-surface-variant">
        Learner Evaluation and Assessment of Faculty — Cebu Technological University, Danao Campus.
      </p>
      {process.env.NODE_ENV !== "production" && (
        <Link href="/dev/kit" className="font-label text-label-lg text-primary underline">
          Component kit
        </Link>
      )}
    </main>
  );
}
