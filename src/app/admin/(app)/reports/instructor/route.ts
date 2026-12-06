import { requireAdmin } from "@/lib/auth/admin";
import { audit } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import { renderInstructorReport } from "@/modules/reports/instructor-pdf";
import { PROVISIONAL_NO_PDF, pdfResponse, periodById } from "@/modules/reports/server";
import { fileSlug } from "@/modules/reports/text";
import { getInstructorDetail } from "@/modules/results/server";

/** One instructor's SAST report PDF. Final results only; every download is logged. */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  const sp = new URL(request.url).searchParams;
  const id = Number(sp.get("instructor"));
  const period = await periodById(Number(sp.get("period")) || null);
  if (!period || !Number.isInteger(id) || id <= 0)
    return new Response("Choose a period and an instructor.", { status: 404 });
  if (period.status !== "closed") return new Response(PROVISIONAL_NO_PDF, { status: 409 });

  const detail = await getInstructorDetail(period.id, id);
  if (!detail) return new Response("This instructor had no class in the period.", { status: 404 });
  if (!detail.result) return new Response("This instructor has no counted forms in the period.", { status: 404 });
  const pdf = await renderInstructorReport({
    detail,
    semester: period.reportLabel,
    generated: formatDateTime(new Date()),
  });
  await audit(admin.userId, "report.download", `period ${period.id} · instructor ${id}`, {
    kind: "instructor",
    period: period.id,
    instructor: id,
    name: detail.person.name,
  });
  return pdfResponse(pdf, `SAST-${fileSlug(detail.person.name)}-${fileSlug(period.label)}.pdf`);
}
