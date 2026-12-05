import "server-only";
import { db } from "@/lib/db/server";
import { type AuditArea, areaPatterns, describeAction, describeActor } from "./describe";

/** Audit log reads. Admin pages only. Student actors are never resolved to a name. */

export type AuditEntry = {
  id: number;
  at: string;
  who: string;
  what: string;
  action: string;
  target: string | null;
  ip: string | null;
};

export async function adminNames(): Promise<Map<string, string>> {
  const { data, error } = await db().from("admins").select("user_id, display_name");
  if (error) throw new Error(`admins: ${error.message}`);
  return new Map((data ?? []).map((a) => [a.user_id, a.display_name]));
}

export const AUDIT_PAGE = 50;

type Row = { id: number; at: string; actor: string; action: string; target: string | null; ip: string | null };

/** Newest first, optionally one area (Settings > Audit log), page by page. */
export async function listAudit(area: AuditArea | null, page: number) {
  let q = db()
    .from("audit_log")
    .select("id, at, actor, action, target, ip", { count: "exact" })
    .order("at", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * AUDIT_PAGE, page * AUDIT_PAGE - 1);
  if (area)
    q = q.or(
      areaPatterns(area)
        .map((p) => `action.like.${p}`)
        .join(","),
    );
  const [{ data, error, count }, names] = await Promise.all([q, adminNames()]);
  if (error) throw new Error(`audit log: ${error.message}`);
  return { entries: ((data ?? []) as Row[]).map((r) => toEntry(r, names)), total: count ?? 0 };
}

/** The dashboard's recent activity: SAO work only (no sign-ins, no student account events). */
export async function recentActivity(limit = 8): Promise<AuditEntry[]> {
  const [{ data, error }, names] = await Promise.all([
    db()
      .from("audit_log")
      .select("id, at, actor, action, target, ip")
      .not("action", "like", "admin.sign_%")
      .not("action", "like", "student.%")
      .order("at", { ascending: false })
      .limit(limit),
    adminNames(),
  ]);
  if (error) throw new Error(`audit log: ${error.message}`);
  return ((data ?? []) as Row[]).map((r) => toEntry(r, names));
}

const toEntry = (r: Row, names: Map<string, string>): AuditEntry => ({
  id: r.id,
  at: r.at,
  who: describeActor(r.actor, names),
  what: describeAction(r.action),
  action: r.action,
  // A student's row id says nothing useful and points at a person: hide it.
  target: r.action.startsWith("student.") ? null : r.target,
  ip: r.ip,
});
