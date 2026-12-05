"use server";

import { headers } from "next/headers";
import { clientIp } from "@/lib/auth/limits";
import { STUDENT_NOT_CONFIGURED, currentStudent, isStudentSignInConfigured } from "@/lib/auth/student";
import { readStudentSecret } from "@/lib/auth/student-session";
import { hmac } from "@/lib/auth/webcrypto";
import { db } from "@/lib/db/server";
import { problemSchema, safePage } from "@/modules/problems/rules";

export type ReportState = { error?: string; fields?: Record<string, string>; sent?: boolean };

/**
 * Report a problem: from any student page, signed in or not (sign-in trouble is the commonest reason).
 * Signed in, the report is linked to the student; signed out, a typed Student ID is kept as text only.
 * At most 5 an hour per device (a hashed IP, never the address) and per student, enforced by the database.
 */
export async function sendProblemReport(_: ReportState, form: FormData): Promise<ReportState> {
  if (!isStudentSignInConfigured()) return { error: STUDENT_NOT_CONFIGURED };
  const student = await currentStudent();
  const parsed = problemSchema.safeParse({
    category: form.get("category"),
    message: form.get("message") ?? "",
    student_id: student ? undefined : String(form.get("student_id") ?? ""),
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
    return { fields };
  }
  const ipKey = await hmac(readStudentSecret()!, `problem-ip:${clientIp(await headers())}`);
  const { error } = await db().rpc("submit_problem_report", {
    p_student: student?.id ?? null,
    p_typed: student ? null : (parsed.data.student_id ?? null),
    p_page: safePage(form.get("page")),
    p_message: parsed.data.message,
    p_category: parsed.data.category,
    p_ip_key: ipKey,
  });
  if (error) {
    if (/too many problem reports/.test(error.message)) {
      return { error: "You've sent 5 reports in the last hour. The SAO has them; try again later if you need to." };
    }
    throw new Error(`problem report: ${error.message}`);
  }
  return { sent: true };
}
