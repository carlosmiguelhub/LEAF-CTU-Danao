import type { Metadata } from "next";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { StudentFrame } from "@/components/student/StudentFrame";
import { StudentNotice } from "@/components/student/StudentNotice";
import { STUDENT_NOT_CONFIGURED, currentStudent, isStudentSignInConfigured } from "@/lib/auth/student";
import { safePage } from "@/modules/problems/rules";
import { ReportForm } from "./ReportForm";
import { NotificationBell } from "../_forms/NotificationBell";

export const metadata: Metadata = { title: "Report a Problem" };

/**
 * Report a problem (report_a_problem/code.html). Open to everyone: signed-in students get the bottom bar,
 * signed-out ones (who can't sign in) a back link to where they came from. ?from= is the page it is about.
 */
export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const student = await currentStudent();
  const asked = (await searchParams).from;
  const from = safePage(asked);
  // "/" is the landing page when it was really the page before; safePage also gives "/" for a missing or bad one.
  const back = from === "/" ? (student ? "/forms" : asked === "/" ? "/" : "/login") : from;
  const ready = isStudentSignInConfigured();
  return (
    <StudentFrame withNav={!!student}>
      <AppBar
        title="Report a Problem"
        back={student ? undefined : { href: back, label: "Back" }}
        actions={student ? <NotificationBell studentId={student.id} /> : undefined}
      />
      <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg">
        <header className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-sm text-on-surface">Report a Problem</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {student ? `${student.name} · ` : ""}A short note to the Student Affairs Office: a missing class, a wrong
            instructor, or trouble signing in.
          </p>
        </header>
        {!ready && <StudentNotice tone="info">{STUDENT_NOT_CONFIGURED}</StudentNotice>}
        <ReportForm page={from} signedIn={!!student} disabled={!ready} back={back} />
      </main>
      {student && <BottomNav />}
    </StudentFrame>
  );
}
