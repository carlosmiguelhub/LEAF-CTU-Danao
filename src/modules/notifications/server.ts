import "server-only";
import { fetchAll } from "@/lib/db/fetch-all";
import { db } from "@/lib/db/server";
import { progressRows } from "@/modules/progress/server";
import { studentReceipt } from "@/modules/receipts/server";
import { REMIND_EVERY_HOURS, dueNotices, nextReminderAt, sumByStudent, withFormsLeft } from "./due";
import { type NoticeKind, PUSHED_KINDS, isDaytime, notice } from "./messages";
import { type PushOutcome, type Subscription, inBatches, readVapid, sendPush } from "./push";

/**
 * Notifications (docs/plans/notifications.md): writing notices into student_notifications (the bell list and the
 * record of what was sent), and pushing them to the phones that allowed it. Callers have passed requireStudent(),
 * requireAdmin() or cronAuthorized().
 */

type OpenPeriod = { id: number; opensAt: string | null; closesAt: string | null };

async function openPeriodRow(): Promise<OpenPeriod | null> {
  const { data, error } = await db()
    .from("evaluation_periods")
    .select("id, opens_at, closes_at")
    .eq("status", "open")
    .maybeSingle();
  if (error) throw new Error(`open period: ${error.message}`);
  return data ? { id: data.id, opensAt: data.opens_at, closesAt: data.closes_at } : null;
}

const started = (p: OpenPeriod, now: Date) => !p.opensAt || new Date(p.opensAt) <= now;

/** Write notices; an existing (student, period, key) is skipped. Returns how many were new. */
async function writeNotices(
  periodId: number,
  closesAt: string | null,
  entries: readonly { studentId: number; kind: NoticeKind; left: number; total: number }[],
  keyFor: (kind: NoticeKind) => string = (kind) => kind,
): Promise<number> {
  let added = 0;
  for (let i = 0; i < entries.length; i += 500) {
    const rows = entries.slice(i, i + 500).map((e) => {
      const n = notice(e.kind, { left: e.left, total: e.total, closesAt });
      return {
        student_id: e.studentId,
        period_id: periodId,
        key: keyFor(e.kind),
        kind: e.kind,
        title: n.title,
        body: n.body,
        link: n.link,
      };
    });
    const { data, error } = await db()
      .from("student_notifications")
      .upsert(rows, { onConflict: "student_id,period_id,key", ignoreDuplicates: true })
      .select("id");
    if (error) throw new Error(`notices: ${error.message}`);
    added += data?.length ?? 0;
  }
  return added;
}

/** The 8 AM job and the SAO's Open button: write what is due now for the open period. */
export async function writeScheduledNotices(now = new Date()): Promise<number> {
  const period = await openPeriodRow();
  if (!period) return 0;
  const students = sumByStudent(await progressRows(period.id));
  const due = dueNotices(now, { started: started(period, now), closesAt: period.closesAt }, students);
  return writeNotices(period.id, period.closesAt, due);
}

export type PushReport = { notices: number; sent: number; gone: number; failed: number; configured: boolean };

/**
 * Push every notice not pushed yet (from the last two days) to its student's phones, and mark it pushed.
 * Phones that unsubscribed are forgotten. Without VAPID keys, nothing is pushed and nothing is marked.
 */
export async function pushPending(now = new Date()): Promise<PushReport> {
  const vapid = readVapid();
  const report: PushReport = { notices: 0, sent: 0, gone: 0, failed: 0, configured: vapid !== null };
  if (!vapid) return report;

  const since = new Date(now.getTime() - 2 * 86_400_000).toISOString();
  const notices = await fetchAll<{
    id: number;
    student_id: number;
    kind: string;
    title: string;
    body: string;
    link: string;
  }>(
    (from, to) =>
      db()
        .from("student_notifications")
        .select("id, student_id, kind, title, body, link")
        .is("pushed_at", null)
        .in("kind", [...PUSHED_KINDS])
        .gte("created_at", since)
        .order("id")
        .range(from, to),
    "unpushed notices",
  );
  report.notices = notices.length;
  if (!notices.length) return report;

  const studentIds = [...new Set(notices.map((n) => n.student_id))];
  const subs = new Map<number, (Subscription & { id: number })[]>();
  for (let i = 0; i < studentIds.length; i += 300) {
    const { data, error } = await db()
      .from("push_subscriptions")
      .select("id, student_id, endpoint, p256dh, auth")
      .in("student_id", studentIds.slice(i, i + 300));
    if (error) throw new Error(`subscriptions: ${error.message}`);
    for (const s of data ?? []) subs.set(s.student_id, [...(subs.get(s.student_id) ?? []), s]);
  }

  const jobs = notices.flatMap((n) => (subs.get(n.student_id) ?? []).map((s) => ({ n, s })));
  const gone = new Set<number>();
  const used = new Set<number>();
  await inBatches(jobs, 50, async ({ n, s }) => {
    const outcome: PushOutcome = await sendPush(vapid, s, {
      title: n.title,
      body: n.body,
      link: n.link,
      tag: `leaf-${n.kind}`,
    });
    report[outcome] += 1;
    if (outcome === "gone") gone.add(s.id);
    if (outcome === "sent") used.add(s.id);
  });

  // Marked even when the student has no phone subscribed: the push step is done for that notice.
  const ids = notices.map((n) => n.id);
  for (let i = 0; i < ids.length; i += 500) {
    const { error } = await db()
      .from("student_notifications")
      .update({ pushed_at: now.toISOString() })
      .in("id", ids.slice(i, i + 500));
    if (error) throw new Error(`mark pushed: ${error.message}`);
  }
  if (gone.size)
    await db()
      .from("push_subscriptions")
      .delete()
      .in("id", [...gone]);
  if (used.size)
    await db()
      .from("push_subscriptions")
      .update({ last_used_at: now.toISOString() })
      .in("id", [...used]);
  return report;
}

/** After the SAO opens a period: the "open" notice now; the push too, unless it is night in Manila. */
export async function noticesAfterOpen(now = new Date()): Promise<void> {
  await writeScheduledNotices(now);
  if (isDaytime(now)) await pushPending(now);
}

/** After a submit: once every form is in, a "receipt ready" note in the bell (not pushed). */
export async function noteReceiptIfComplete(studentId: number): Promise<void> {
  const receipt = await studentReceipt(studentId);
  if (!receipt?.complete || !receipt.periodOpen) return;
  await writeNotices(receipt.periodId, null, [{ studentId, kind: "receipt", left: 0, total: receipt.total }]);
}

export type RemindResult =
  | { ok: true; students: number; push: PushReport }
  | { ok: false; reason: "no_open_period" | "too_soon" | "none_left"; nextAt?: Date };

/** The SAO's "Send a reminder": to every student with forms left in the open period, at most every 6 hours. */
export async function remindNow(now = new Date()): Promise<RemindResult> {
  const period = await openPeriodRow();
  if (!period || !started(period, now)) return { ok: false, reason: "no_open_period" };
  const last = await lastReminderAt(period.id);
  const nextAt = nextReminderAt(last, now);
  if (nextAt) return { ok: false, reason: "too_soon", nextAt };

  const left = withFormsLeft(sumByStudent(await progressRows(period.id)));
  if (!left.length) return { ok: false, reason: "none_left" };
  const key = `sao:${now.toISOString().slice(0, 16)}`;
  await writeNotices(
    period.id,
    period.closesAt,
    left.map((s) => ({ ...s, kind: "sao_reminder" as const })),
    () => key,
  );
  return { ok: true, students: left.length, push: await pushPending(now) };
}

/** When the SAO last sent a reminder in this period, or null. */
export async function lastReminderAt(periodId: number): Promise<string | null> {
  const { data, error } = await db()
    .from("student_notifications")
    .select("created_at")
    .eq("period_id", periodId)
    .eq("kind", "sao_reminder")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`last reminder: ${error.message}`);
  return data?.created_at ?? null;
}

export { REMIND_EVERY_HOURS };

// ---- The student's bell ----------------------------------------------------------------------------------------

export type BellItem = { id: number; title: string; body: string; link: string; createdAt: string; read: boolean };

export async function myNotices(studentId: number, limit = 30): Promise<BellItem[]> {
  const { data, error } = await db()
    .from("student_notifications")
    .select("id, title, body, link, created_at, read_at")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`notices: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    link: r.link,
    createdAt: r.created_at,
    read: r.read_at !== null,
  }));
}

export async function unreadCount(studentId: number): Promise<number> {
  const { count, error } = await db()
    .from("student_notifications")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId)
    .is("read_at", null);
  if (error) throw new Error(`unread: ${error.message}`);
  return count ?? 0;
}

export async function markAllRead(studentId: number): Promise<void> {
  const { error } = await db()
    .from("student_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("student_id", studentId)
    .is("read_at", null);
  if (error) throw new Error(`mark read: ${error.message}`);
}

// ---- Phones ----------------------------------------------------------------------------------------------------

/** This browser's subscription now belongs to this student (a shared phone moves to whoever turned it on last). */
export async function saveSubscription(studentId: number, sub: Subscription): Promise<void> {
  const { error } = await db()
    .from("push_subscriptions")
    .upsert(
      { student_id: studentId, endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
      { onConflict: "endpoint" },
    );
  if (error) throw new Error(`subscribe: ${error.message}`);
}

export async function removeSubscription(studentId: number, endpoint: string): Promise<void> {
  const { error } = await db().from("push_subscriptions").delete().eq("student_id", studentId).eq("endpoint", endpoint);
  if (error) throw new Error(`unsubscribe: ${error.message}`);
}

/** Log out ends the student's session everywhere, so their reminders stop everywhere too. */
export async function removeAllSubscriptions(studentId: number): Promise<void> {
  const { error } = await db().from("push_subscriptions").delete().eq("student_id", studentId);
  if (error) throw new Error(`unsubscribe all: ${error.message}`);
}
