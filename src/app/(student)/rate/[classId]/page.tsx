import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AppBar } from "@/components/student/AppBar";
import { PillButton } from "@/components/student/PillButton";
import { StudentFrame } from "@/components/student/StudentFrame";
import { Icon } from "@/components/ui/Icon";
import { requireStudent } from "@/lib/auth/student";
import { formState, openPeriod } from "@/modules/forms/server";
import { RatingForm } from "./RatingForm";

export const metadata: Metadata = { title: "Rate" };

/** The rating form for one class. A task screen: back arrow, no bottom bar; wider on tablets and laptops. */
export default async function RatePage({ params }: { params: Promise<{ classId: string }> }) {
  const student = await requireStudent();
  const { classId: raw } = await params;
  if (!/^\d{1,9}$/.test(raw)) notFound();
  const classId = Number(raw);
  const [form, period] = await Promise.all([formState(student.id, classId), openPeriod()]);
  if (form?.status === "done") redirect(`/rate/${classId}/done`);

  return (
    <StudentFrame className="md:max-w-[880px]">
      <AppBar back={{ href: "/forms", label: "My Forms" }} title="Rating form" />
      {form && period ? (
        <RatingForm
          draft={{ student: student.id, period: period.id, classId }}
          info={{ courseCode: form.courseCode, title: form.title, section: form.section, instructor: form.instructor }}
          initialAnswers={form.answers}
          initialComment={form.comment}
        />
      ) : (
        <main className="flex flex-col items-center gap-gutter-md px-page-margin py-section text-center">
          <Icon name="lock" className="text-[40px] text-on-surface-variant" />
          <h1 className="font-title text-title-lg text-on-surface">This form isn&apos;t open</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            The evaluation period may have ended, or this class isn&apos;t on your list.
          </p>
          <PillButton href="/forms">Back to My Forms</PillButton>
        </main>
      )}
    </StudentFrame>
  );
}
