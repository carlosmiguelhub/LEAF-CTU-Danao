import { requireAdmin } from "@/lib/auth/admin";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { readProgressParams } from "@/modules/progress/params";
import {
  countedPeriods,
  pickPeriod,
  progressRows,
  reminderStudents,
  semesterSections,
} from "@/modules/progress/server";
import { reminderRows } from "@/modules/progress/summary";

/**
 * The reminder list (CSV): students not done, with their sections and forms left, for the period and college
 * on screen. Names and status only. Logged, since it is a list of students leaving LEAF.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  const p = readProgressParams(Object.fromEntries(new URL(request.url).searchParams));
  const period = pickPeriod(await countedPeriods(), p.period);
  if (!period) return new Response("No period has opened yet.", { status: 404 });
  const [rows, sections] = await Promise.all([progressRows(period.id), semesterSections(period.semesterId)]);
  const inCollege = new Set(sections.filter((s) => !p.college || s.collegeId === p.college).map((s) => s.id));
  const students = await reminderStudents(
    rows.filter((r) => inCollege.has(r.sectionId)),
    sections,
  );
  const csv = toCsv(reminderRows(students));
  await audit(admin.userId, "progress.export", String(period.id), {
    college: p.college,
    students: students.filter((s) => s.status !== "done").length,
  });
  const name = `leaf-reminders-${period.label.replace(/[^\w]+/g, "-").toLowerCase()}.csv`;
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
