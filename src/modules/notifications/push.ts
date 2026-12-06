import "server-only";
import webpush from "web-push";

/**
 * Web push (docs/plans/notifications.md). The VAPID key pair identifies LEAF to the phones' push services
 * (Google's, Apple's, Mozilla's); the message travels encrypted to the one browser that subscribed.
 */

export type VapidConfig = { publicKey: string; privateKey: string; subject: string };

/** The keys from the environment, or null while they are missing or placeholders (then nothing is pushed). */
export function readVapid(env: Record<string, string | undefined> = process.env): VapidConfig | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  const real = (v: string | undefined) => !!v && !/placeholder|change-me/i.test(v);
  if (!real(publicKey) || !real(privateKey) || !real(subject)) return null;
  if (!/^(mailto:|https:\/\/)/.test(subject!)) return null;
  return { publicKey: publicKey!, privateKey: privateKey!, subject: subject! };
}

export type Subscription = { endpoint: string; p256dh: string; auth: string };

/** What a phone shows (read by src/app/sw.ts). */
export type PushPayload = { title: string; body: string; link: string; tag: string };

/** Sent, the browser is gone for good (unsubscribed or uninstalled: delete it), or failed for now. */
export type PushOutcome = "sent" | "gone" | "failed";

export async function sendPush(vapid: VapidConfig, sub: Subscription, payload: PushPayload): Promise<PushOutcome> {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      {
        vapidDetails: vapid,
        // A reminder a day late is no use: the push service may drop it after 12 hours.
        TTL: 12 * 60 * 60,
        urgency: "normal",
        timeout: 10_000,
      },
    );
    return "sent";
  } catch (e) {
    const status = (e as { statusCode?: number }).statusCode;
    return status === 404 || status === 410 ? "gone" : "failed";
  }
}

/** Run `work` over `items`, `limit` at a time. */
export async function inBatches<T>(items: readonly T[], limit: number, work: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += limit) await Promise.all(items.slice(i, i + limit).map(work));
}
