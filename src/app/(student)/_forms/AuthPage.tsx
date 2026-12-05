import Link from "next/link";
import { StudentFrame } from "@/components/student/StudentFrame";

/**
 * The phone column for the signed-out screens: centred, no bottom bar. `from` is this page, for the
 * "Trouble signing in?" link to Report a Problem.
 */
export function AuthPage({
  children,
  footer,
  from,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  from?: string;
}) {
  return (
    <StudentFrame className="justify-between px-page-margin py-section">
      <main className="flex flex-col gap-section">{children}</main>
      <footer className="flex flex-col gap-gutter-sm pt-section text-center font-body text-body-sm text-on-surface-variant">
        {from && (
          <Link href={`/report?from=${encodeURIComponent(from)}`} className="font-label text-label-lg text-primary">
            Trouble signing in? Report a problem
          </Link>
        )}
        <span>{footer ?? "Cebu Technological University · Danao Campus"}</span>
      </footer>
    </StudentFrame>
  );
}
