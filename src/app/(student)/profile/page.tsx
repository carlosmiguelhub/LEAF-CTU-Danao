import type { Metadata } from "next";
import Link from "next/link";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { Card } from "@/components/student/Card";
import { StudentFrame } from "@/components/student/StudentFrame";
import { Icon } from "@/components/ui/Icon";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";
import { currentSections, requireStudent } from "@/lib/auth/student";
import { readTurnstile } from "@/lib/auth/turnstile";
import { ChangePasswordForm } from "../_forms/ChangePasswordForm";
import { InstallPrompt } from "../_forms/InstallPrompt";
import { LogoutButton } from "../_forms/LogoutButton";
import { NotificationBell } from "../_forms/NotificationBell";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const student = await requireStudent();
  const sections = await currentSections(student.id);
  const initials = `${student.firstName[0] ?? ""}${student.lastName[0] ?? ""}`.toUpperCase();
  return (
    <StudentFrame withNav>
      <AppBar title="Profile" actions={<NotificationBell studentId={student.id} />} />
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

        <Link
          href="/receipt"
          className="flex items-center gap-gutter-md rounded-md border border-outline-variant/60 bg-surface-container-low p-gutter-lg hover:bg-surface-container"
        >
          <Icon name="receipt_long" className="text-[24px] text-primary" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-title text-title-md text-on-surface">Completion receipt</span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Proof for the SAO once every form is submitted
            </span>
          </span>
          <Icon name="chevron_right" className="text-[24px] text-on-surface-variant" />
        </Link>

        <Card as="section">
          <h2 className="font-title text-title-md text-on-surface">Appearance</h2>
          <ThemeSwitch side="student" />
          <p className="font-body text-body-sm text-on-surface-variant">
            System follows your phone&apos;s light or dark setting.
          </p>
        </Card>

        <Card as="section">
          <h2 className="font-title text-title-md text-on-surface">Change password</h2>
          <ChangePasswordForm siteKey={readTurnstile()?.siteKey ?? null} />
        </Card>

        <div className="flex flex-col gap-gutter-sm">
          <InstallPrompt />
          <LogoutButton />
          <p className="text-center font-body text-body-sm text-on-surface-variant">
            Logging out signs you out on every device and clears answers kept on this phone.{" "}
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
