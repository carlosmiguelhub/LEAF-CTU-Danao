"use server";

import { z } from "zod";
import { currentStudent } from "@/lib/auth/student";
import { markAllRead, removeSubscription, saveSubscription } from "@/modules/notifications/server";

/**
 * The bell and phone reminders (docs/plans/notifications.md). Each acts for the signed-in student only; signed
 * out, they do nothing (the page itself sends the student to sign in).
 */

const base64url = z
  .string()
  .regex(/^[A-Za-z0-9_-]+={0,2}$/)
  .max(200);
const subscription = z.object({
  endpoint: z.url({ protocol: /^https$/ }).max(1000),
  p256dh: base64url,
  auth: base64url.max(100),
});

/** This phone's push subscription now belongs to the signed-in student. */
export async function saveMySubscription(input: unknown): Promise<{ ok: boolean }> {
  const s = await currentStudent();
  const p = subscription.safeParse(input);
  if (!s || !p.success) return { ok: false };
  await saveSubscription(s.id, p.data);
  return { ok: true };
}

export async function removeMySubscription(endpoint: unknown): Promise<void> {
  const s = await currentStudent();
  const p = z.url().max(1000).safeParse(endpoint);
  if (!s || !p.success) return;
  await removeSubscription(s.id, p.data);
}

export async function markNoticesRead(): Promise<void> {
  const s = await currentStudent();
  if (s) await markAllRead(s.id);
}
