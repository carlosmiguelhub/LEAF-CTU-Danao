import { requireAdmin } from "@/lib/auth/admin";
import { audit } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import { allColleges } from "@/modules/progress/server";
import { renderCollegeReport } from "@/modules/reports/college-pdf";
import { PROVISIONAL_NO_PDF, pdfResponse, periodById } from "@/modules/reports/server";
import { fileSlug } from "@/modules/reports/text";
import { readResultsParams } from "@/modules/results/params";
import { instructorResults } from "@/modules/results/server";
import { filterRows } from "@/modules/results/table";

/**
 * The per-college SAST Consolidated Report PDF (docs/SPEC.md > Consolidated report). Final results only: refused
 * while the period is open. Every download is logged, so the SAO can see which colleges were sent theirs.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  const p = readResultsParams(Object.fromEntries(new URL(request.url).searchParams));
  const [period, colleges] = await Promise.all([periodById(p.period), allColleges()]);
  const college = colleges.find((c) => c.id === p.college);
  if (!period || !college) return new Response("Choose a period and a college.", { status: 404 });
  if (period.status !== "closed") return new Response(PROVISIONAL_NO_PDF, { status: 409 });

  const rows = filterRows(await instructorResults(period.id), {
    college: college.id,
    program: null,
    flagged: false,
    q: "",
  });
  if (rows.length === 0) {
    return new Response(`No ${college.code} instructor has counted forms in this period.`, { status: 404 });
  }
  const pdf = await renderCollegeReport({
    college,
    semester: period.reportLabel,
    rows,
    generated: formatDateTime(new Date()),
  });
  await audit(admin.userId, "report.download", `period ${period.id} · ${college.code}`, {
    kind: "college",
    period: period.id,
    college: college.code,
    instructors: rows.length,
  });
  return pdfResponse(pdf, `SAST-${college.code}-${fileSlug(period.label)}.pdf`);
}
