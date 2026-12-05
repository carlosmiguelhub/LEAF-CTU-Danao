import { notFound } from "next/navigation";
import { RatingForm } from "@/app/(student)/rate/[classId]/RatingForm";
import { AppBar } from "@/components/student/AppBar";
import { StudentFrame } from "@/components/student/StudentFrame";

/**
 * Dev-only preview of the rating form with sample data (404 in production). Taps are kept on this browser
 * (student 0) and the saves to the server fail, since there is no signed-in student; the layout is the point.
 */
export default function RatingPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="theme-student min-h-dvh bg-surface font-body text-on-surface">
      <StudentFrame className="md:max-w-[880px]">
        <AppBar back={{ href: "/dev/kit", label: "Kit" }} title="Rating form" />
        <RatingForm
          draft={{ student: 0, period: 0, classId: 1 }}
          info={{
            courseCode: "IT 314",
            title: "Web Systems and Technologies",
            section: "BSIT 3A Day",
            instructor: "Instructor, Sample A.",
          }}
          initialAnswers={{ 1: 5, 2: 4, 3: 5 }}
          initialComment=""
        />
      </StudentFrame>
    </div>
  );
}
