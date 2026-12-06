"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/components/sao/ActionForm";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/admin";
import { formatDateTime } from "@/lib/format";
import { remindNow } from "@/modules/notifications/server";

/**
 * "Send a reminder" (docs/plans/notifications.md): a bell message, and a phone notification where allowed, to
 * every student with forms left in the open period. At most once every 6 hours; audit-logged.
 */
export async function sendReminder(): Promise<ActionState> {
  const admin = await requireAdmin();
  const r = await remindNow();
  if (!r.ok) {
    if (r.reason === "too_soon")
      return { error: `A reminder went out recently. The next one can go at ${formatDateTime(r.nextAt!)}.` };
    if (r.reason === "none_left") return { ok: "Every student has finished. No reminder was needed." };
    return { error: "There is no open period that has started." };
  }
  await audit(admin.userId, "notify.remind", null, { students: r.students, ...r.push });
  revalidatePath("/admin/progress");
  const phones = r.push.configured
    ? ` ${r.push.sent.toLocaleString()} phone ${r.push.sent === 1 ? "notification" : "notifications"} sent.`
    : " Phone notifications aren't set up (VAPID keys), so it is in their bell only.";
  return {
    ok: `Reminder sent to ${r.students.toLocaleString()} ${r.students === 1 ? "student" : "students"} with forms left.${phones}`,
  };
}
