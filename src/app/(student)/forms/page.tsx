import type { Metadata } from "next";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { StudentFrame } from "@/components/student/StudentFrame";
import { requireStudent } from "@/lib/auth/student";

export const metadata: Metadata = { title: "My Forms" };

/** My Forms. The list of classes to rate is built in Phase 7; for now it greets the signed-in student. */
export default async function FormsPage() {
  const student = await requireStudent();
  return (
    <StudentFrame withNav>
      <AppBar title="My Forms" />
      <main className="flex flex-col gap-gutter-md px-page-margin py-gutter-lg">
        <h1 className="font-headline text-headline-sm text-on-surface">Hi, {student.firstName}</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Your instructors to rate will appear here when the SAO opens the evaluation.
        </p>
      </main>
      <BottomNav />
    </StudentFrame>
  );
}
