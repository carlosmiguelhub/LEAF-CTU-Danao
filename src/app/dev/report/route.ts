import { renderCollegeReport } from "@/modules/reports/college-pdf";
import { renderInstructorReport } from "@/modules/reports/instructor-pdf";
import { instructorDetail } from "@/modules/results/detail";
import type { InstructorRow } from "@/modules/results/table";
import { type PartTotals, resultFromTotals } from "@/modules/sast/aggregate";

/**
 * Development only: the two PDF reports with made-up instructors, to check the layout without a database.
 * /dev/report (college, 70 rows: two pages) or /dev/report?kind=instructor. 404 in production.
 */

const SURNAMES = ["ABAD", "BAUTISTA", "CRUZ", "DELA CRUZ", "ESPINOSA", "FLORES", "GARCIA", "PEÑA", "REYES", "YAP"];
const totals = (i: number): PartTotals[] =>
  [1, 2, 3].map((p) => ({ part: p as 1 | 2 | 3, forms: 20, sum: 560 + ((i * 37 * p) % 440), answers: 200 }));

const row = (i: number): InstructorRow => ({
  instructorId: i + 1,
  name: `${SURNAMES[i % SURNAMES.length]}, SAMPLE ${String.fromCharCode(65 + (i % 26))}.`,
  rank: "INSTRUCTOR I",
  collegeId: 1,
  collegeCode: "COT",
  collegeName: "College of Technology",
  programIds: [],
  result: resultFromTotals(totals(i)),
});

export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const semester = "First Semester, SY 2026-2027 (SAMPLE)";
  const generated = "sample data";
  const kind = new URL(request.url).searchParams.get("kind");
  const pdf =
    kind === "instructor"
      ? await renderInstructorReport({
          semester,
          generated,
          detail: instructorDetail({
            person: row(7),
            classes: [
              {
                classId: 1,
                courseCode: "IT 314",
                subjectTitle: "Web Systems",
                section: "BSIT 3A Day",
                due: 38,
                submitted: 30,
              },
              {
                classId: 2,
                courseCode: "IT 316",
                subjectTitle: "Networks",
                section: "BSIT 3B Day",
                due: 40,
                submitted: 25,
              },
            ],
            classSums: [...totals(3), ...totals(5)].map((t, k) => ({ ...t, classId: k < 3 ? 1 : 2 })),
            itemSums: Array.from({ length: 30 }, (_, k) => ({ no: k + 1, forms: 40, sum: 120 + k * 2 })),
            comments: ["Explains clearly and is always on time.", "Salamat sir 😊 more examples please."],
          }),
        })
      : await renderCollegeReport({
          college: { code: "COT", name: "College of Technology" },
          semester,
          generated,
          rows: Array.from({ length: 70 }, (_, i) => row(i)),
        });
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" },
  });
}
