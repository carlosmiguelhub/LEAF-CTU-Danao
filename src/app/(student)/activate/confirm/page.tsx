import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthHeader } from "@/components/student/AuthHeader";
import { Card } from "@/components/student/Card";
import { PrivacyText } from "@/components/student/PrivacyText";
import { StudentNotice } from "@/components/student/StudentNotice";
import { currentSections, ticketStudent } from "@/lib/auth/student";
import { sectionHint } from "@/lib/auth/student-rules";
import { db } from "@/lib/db/server";
import { reportName } from "@/modules/sast/scoring";
import { AuthPage } from "../../_forms/AuthPage";
import { NewPasswordForm } from "../../_forms/NewPasswordForm";

export const metadata: Metadata = { title: "Activate your account" };

/** Step 2 of 2: is this you? Privacy consent. Choose a password. Needs the ticket from step 1. */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sid = await ticketStudent("claim");
  if (!sid) redirect("/activate?expired=1");
  const { data, error } = await db()
    .from("students")
    .select("student_id, last_name, first_name, middle_initial, suffix, claimed_at, colleges(name)")
    .eq("id", sid)
    .single();
  if (error) throw new Error(`student: ${error.message}`);
  if (data.claimed_at) redirect("/login");
  const sections = await currentSections(sid);
  const hint = sectionHint((await searchParams).s);
  const college = (data.colleges as unknown as { name: string } | null)?.name;
  const mismatch = hint && sections.length > 0 && !sections.some((s) => s.toUpperCase().startsWith(hint.toUpperCase()));

  return (
    <AuthPage from="/activate">
      <AuthHeader
        icon="person"
        step="Step 2 of 2"
        title="Is this you?"
        subtitle="Check your details, then choose a password."
      />
      <Card>
        <span className="font-title text-title-lg text-on-surface">
          {reportName(data)}
          {data.suffix ? ` ${data.suffix}` : ""}
        </span>
        <dl className="grid grid-cols-[96px_1fr] gap-y-gutter-xs font-body text-body-md">
          <dt className="text-on-surface-variant">Student ID</dt>
          <dd className="font-mono text-mono-md text-on-surface">{data.student_id}</dd>
          <dt className="text-on-surface-variant">College</dt>
          <dd className="text-on-surface">{college ?? "—"}</dd>
          <dt className="text-on-surface-variant">Section</dt>
          <dd className="text-on-surface">
            {sections.length ? sections.join(", ") : "Irregular (classes listed one by one)"}
          </dd>
        </dl>
      </Card>
      {mismatch && (
        <StudentNotice tone="info">
          Your class link was for {hint}, but you&apos;re listed in {sections.join(", ")}. If that&apos;s wrong, tell
          the SAO before rating.
        </StudentNotice>
      )}
      <p className="font-body text-body-sm text-on-surface-variant">
        Not you, or the details are wrong? Don&apos;t continue: tell the SAO so they can fix your record.
      </p>
      <details className="rounded-md border border-outline-variant/60 p-gutter-md">
        <summary className="cursor-pointer font-label text-label-lg text-primary">Read the privacy notice</summary>
        <div className="pt-gutter-md">
          <PrivacyText />
        </div>
      </details>
      <NewPasswordForm purpose="claim" restart="/activate" />
    </AuthPage>
  );
}
