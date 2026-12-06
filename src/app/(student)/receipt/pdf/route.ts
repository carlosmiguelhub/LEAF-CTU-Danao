import { redirect } from "next/navigation";
import { currentSections, requireStudent } from "@/lib/auth/student";
import { formatDateTime } from "@/lib/format";
import { renderReceipt } from "@/modules/receipts/receipt-pdf";
import { studentReceipt } from "@/modules/receipts/server";
import { pdfResponse } from "@/modules/reports/server";
import { fileSlug } from "@/modules/reports/text";

/**
 * The receipt PDF. Only once every form is submitted: otherwise back to /receipt, which shows what is left, so
 * typing this address doesn't get around the rule. Not cached anywhere (no-store; the service worker caches the
 * app shell only).
 */
export async function GET() {
  const student = await requireStudent();
  const [receipt, sections] = await Promise.all([studentReceipt(student.id), currentSections(student.id)]);
  if (!receipt?.complete || !receipt.code) redirect("/receipt");

  const pdf = await renderReceipt({
    name: student.name,
    studentId: student.studentId,
    sections: sections.join(", ") || "Irregular",
    period: receipt.periodLabel,
    lines: receipt.lines.map((l) => ({
      courseCode: l.courseCode,
      instructor: l.instructor,
      submitted: l.submittedAt ? formatDateTime(l.submittedAt) : null,
    })),
    done: receipt.done,
    total: receipt.total,
    code: receipt.code,
    issued: formatDateTime(new Date()),
  });
  return pdfResponse(pdf, `LEAF-receipt-${student.studentId}-${fileSlug(receipt.periodLabel)}.pdf`);
}
