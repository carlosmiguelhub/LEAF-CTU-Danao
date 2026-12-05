import { StudentFrame } from "@/components/student/StudentFrame";

/** The phone column for the signed-out screens: centred, no bottom bar. */
export function AuthPage({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <StudentFrame className="justify-between px-page-margin py-section">
      <main className="flex flex-col gap-section">{children}</main>
      <footer className="pt-section text-center font-body text-body-sm text-on-surface-variant">
        {footer ?? "Cebu Technological University · Danao Campus"}
      </footer>
    </StudentFrame>
  );
}
