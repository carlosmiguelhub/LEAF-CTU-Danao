import "server-only";
import { headers } from "next/headers";
import { clientIp } from "@/lib/auth/limits";
import { db } from "@/lib/db/server";

/**
 * Append one line to audit_log (append-only in the database). Every SAO write calls this.
 * actor: the admin's user id, 'system', or 'student:<id>'. action: dotted, e.g. 'admin.sign_in', 'period.open'.
 */
export async function audit(
  actor: string,
  action: string,
  target?: string | null,
  detail?: Record<string, unknown> | null,
): Promise<void> {
  const ip = clientIp(await headers());
  const { error } = await db()
    .from("audit_log")
    .insert({ actor, action, target: target ?? null, detail: detail ?? null, ip: ip === "unknown" ? null : ip });
  if (error) throw new Error(`audit ${action}: ${error.message}`);
}
