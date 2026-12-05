import type { Metadata } from "next";
import Link from "next/link";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { Card } from "@/components/student/Card";
import { PillButton } from "@/components/student/PillButton";
import { StudentFrame } from "@/components/student/StudentFrame";
import { currentSections, requireStudent } from "@/lib/auth/student";
import { readTurnstile } from "@/lib/auth/turnstile";
import { signOutStudent } from "../actions";
import { ChangePasswordForm } from "../_forms/ChangePasswordForm";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const student = await requireStudent();
  const sections = await currentSections(student.id);
  const initials = `${student.firstName[0] ?? ""}${student.lastName[0] ?? ""}`.toUpperCase();
  return (
    <StudentFrame withNav>
      <AppBar title="Profile" />
      <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg">
        <section className="flex items-center gap-gutter-md">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-container font-title text-title-lg text-on-primary-container">
            {initials}
          </div>
          <div className="flex min-w-0 flex-col">
            <h1 className="truncate font-title text-title-lg text-on-surface">{student.name}</h1>
            <span className="font-body text-body-md text-on-surface-variant">
              {sections.join(", ") || student.college.code}
            </span>
          </div>
        </section>

        <Card as="section">
          <h2 className="font-title text-title-md text-on-surface">Student account</h2>
          <dl className="grid grid-cols-[96px_1fr] gap-y-gutter-sm font-body text-body-md">
            <dt className="text-on-surface-variant">Student ID</dt>
            <dd className="font-mono text-mono-md text-on-surface">{student.studentId}</dd>
            <dt className="text-on-surface-variant">College</dt>
            <dd className="text-on-surface">{student.college.name}</dd>
            <dt className="text-on-surface-variant">Section</dt>
            <dd className="text-on-surface">{sections.join(", ") || "Irregular"}</dd>
            <dt className="text-on-surface-variant">Campus</dt>
            <dd className="text-on-surface">CTU Danao Campus</dd>
          </dl>
          <p className="font-body text-body-sm text-on-surface-variant">
            Something wrong here? Use Report a Problem so the SAO can fix your record.
          </p>
        </Card>

        <Card as="section">
          <h2 className="font-title text-title-md text-on-surface">Change password</h2>
          <ChangePasswordForm siteKey={readTurnstile()?.siteKey ?? null} />
        </Card>

        <div className="flex flex-col gap-gutter-sm">
          <form action={signOutStudent}>
            <PillButton type="submit" variant="outlined" icon="logout" block large>
              Log out
            </PillButton>
          </form>
          <p className="text-center font-body text-body-sm text-on-surface-variant">
            Logging out signs you out on every device.{" "}
            <Link href="/privacy" className="text-primary underline">
              Privacy notice
            </Link>
          </p>
        </div>
      </main>
      <BottomNav />
    </StudentFrame>
  );
}
