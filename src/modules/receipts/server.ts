import "server-only";
import { db } from "@/lib/db/server";
import { reportName } from "@/modules/sast/scoring";
import { readReceiptSecret, receiptCode } from "./code";
import { type ReceiptRaw, type ReceiptView, receiptView } from "./view";

export type Receipt = ReceiptView & {
  /** Set only when every form is submitted and RECEIPT_SECRET is set. */
  code: string | null;
};

/**
 * A student's receipt for their latest started period, or null when they have no class in one.
 * Callers have passed requireStudent() (the student's own) or requireAdmin() (the SAO's check). Never a score.
 */
export async function studentReceipt(studentRowId: number): Promise<Receipt | null> {
  const { data, error } = await db().rpc("student_receipt", { p_student: studentRowId });
  if (error) throw new Error(`receipt: ${error.message}`);
  if (!data) return null;
  const view = receiptView(data as unknown as ReceiptRaw);
  const secret = readReceiptSecret();
  const code = view.complete && secret ? receiptCode(secret, view.periodId, studentRowId, view.responseIds) : null;
  return { ...view, code };
}

export type ReceiptStudent = { id: number; studentId: string; name: string };

/** The student with this Student ID, for the SAO's check. */
export async function studentByStudentId(studentId: string): Promise<ReceiptStudent | null> {
  const { data, error } = await db()
    .from("students")
    .select("id, student_id, last_name, first_name, middle_initial, suffix")
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw new Error(`student: ${error.message}`);
  if (!data) return null;
  return {
    id: data.id,
    studentId: data.student_id,
    name: `${reportName(data)}${data.suffix ? ` ${data.suffix}` : ""}`,
  };
}
