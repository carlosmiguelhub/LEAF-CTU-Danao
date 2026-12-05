import type { Metadata } from "next";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { PrivacyText } from "@/components/student/PrivacyText";
import { StudentFrame } from "@/components/student/StudentFrame";
import { currentStudent } from "@/lib/auth/student";

export const metadata: Metadata = { title: "Privacy notice" };

/** Public: also linked from sign-in and shown at first sign-in. */
export default async function PrivacyPage() {
  const student = await currentStudent();
  return (
    <StudentFrame withNav={!!student}>
      <AppBar back={{ href: student ? "/profile" : "/login" }} title="Privacy notice" />
      <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg">
        <h1 className="font-headline text-headline-sm text-on-surface">Your data in LEAF</h1>
        <PrivacyText />
      </main>
      {student && <BottomNav />}
    </StudentFrame>
  );
}
