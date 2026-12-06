"use server";

import type { ActionState } from "@/components/sao/ActionForm";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/admin";
import { checkSchema, checkVerdict } from "@/modules/receipts/check";
import { RECEIPT_NOT_CONFIGURED, readReceiptSecret } from "@/modules/receipts/code";
import { studentByStudentId, studentReceipt } from "@/modules/receipts/server";

/**
 * Check a student's completion receipt (docs/plans/completion-receipt.md): the typed code against the one their
 * forms give now. Answers with counts only, never a score. Every check is audit-logged.
 */
export async function checkReceipt(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  if (!readReceiptSecret()) return { error: RECEIPT_NOT_CONFIGURED };
  const p = checkSchema.safeParse({ studentId: form.get("studentId") ?? "", code: form.get("code") ?? "" });
  if (!p.success) {
    const fields: Record<string, string> = {};
    for (const i of p.error.issues) fields[String(i.path[0] ?? "")] ??= i.message;
    return { error: "Check the highlighted fields.", fields };
  }

  const student = await studentByStudentId(p.data.studentId);
  if (!student) return { error: `No student has Student ID ${p.data.studentId}.`, fields: { studentId: "Not found" } };
  const receipt = await studentReceipt(student.id);
  const verdict = checkVerdict(receipt, p.data.code);
  await audit(admin.userId, "receipt.check", student.studentId, {
    verdict,
    period: receipt?.periodId ?? null,
  });

  const who = `${student.name} (${student.studentId})`;
  switch (verdict) {
    case "match":
      return {
        ok: `Matches. ${who} submitted all ${receipt!.total} ${receipt!.total === 1 ? "form" : "forms"} for ${receipt!.periodLabel}.`,
      };
    case "mismatch":
      return {
        error: `Does not match. ${who} has submitted every form for ${receipt!.periodLabel}, but their receipt has a different code. Ask them to open the receipt again on their phone.`,
        fields: { code: "Not this student's code" },
      };
    case "incomplete":
      return {
        error: `Not complete. ${who} has submitted ${receipt!.done} of ${receipt!.total} forms for ${receipt!.periodLabel}, so no receipt is valid now. A form may have been voided after the receipt was issued.`,
      };
    case "no_period":
      return { error: `${who} has no class in an evaluation that has started.` };
  }
}
