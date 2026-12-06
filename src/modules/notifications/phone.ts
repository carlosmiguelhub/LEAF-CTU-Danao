import { isIos } from "@/modules/pwa/install";

/**
 * Phone reminders in the browser (docs/plans/notifications.md): what this phone can do, and turning web push on
 * and off. Browser-only; the pure `reminderState` is unit-tested.
 */

export type ReminderState =
  /** The server has no VAPID keys: the bell works, phone reminders don't. */
  | "not_configured"
  /** iPhone in Safari: web push needs LEAF on the Home Screen first (iOS 16.4+). */
  | "ios_install"
  /** This browser has no web push. */
  | "unsupported"
  /** No service worker (development, or it hasn't started): can't subscribe here. */
  | "not_ready"
  /** The student tapped Block once: only the phone's settings can undo it. */
  | "blocked"
  | "off"
  | "on";

export function reminderState(env: {
  configured: boolean;
  ios: boolean;
  standalone: boolean;
  supported: boolean;
  workerReady: boolean;
  permission: NotificationPermission | null;
  subscribed: boolean;
}): ReminderState {
  if (!env.configured) return "not_configured";
  if (env.ios && !env.standalone) return "ios_install";
  if (!env.supported) return "unsupported";
  if (!env.workerReady) return "not_ready";
  if (env.permission === "denied") return "blocked";
  if (env.subscribed && env.permission === "granted") return "on";
  return "off";
}

/** The VAPID public key as push managers want it. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export type SubscriptionJson = { endpoint: string; p256dh: string; auth: string };

const supported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** The service worker, if one is running within a few seconds (it only runs in production builds). */
async function worker(waitMs = 3000): Promise<ServiceWorkerRegistration | null> {
  if (!supported()) return null;
  const ready = navigator.serviceWorker.ready;
  const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs));
  return Promise.race([ready, late]);
}

const toJson = (s: PushSubscription): SubscriptionJson | null => {
  const j = s.toJSON();
  return j.endpoint && j.keys?.p256dh && j.keys?.auth
    ? { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }
    : null;
};

/** What to show on this phone, and its current subscription if reminders are on. */
export async function readPhone(
  publicKey: string | null,
): Promise<{ state: ReminderState; sub: SubscriptionJson | null }> {
  const reg = await worker();
  const sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
  const state = reminderState({
    configured: !!publicKey,
    ios: isIos(navigator.userAgent, navigator.maxTouchPoints),
    standalone:
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    supported: supported(),
    workerReady: reg !== null,
    permission: "Notification" in window ? Notification.permission : null,
    subscribed: sub !== null,
  });
  return { state, sub: sub ? toJson(sub) : null };
}

/** Ask (this must follow a tap), then subscribe. Null when the student said no or it failed. */
export async function turnOn(publicKey: string): Promise<SubscriptionJson | null> {
  if ((await Notification.requestPermission()) !== "granted") return null;
  const reg = await worker();
  if (!reg) return null;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  return toJson(sub);
}

/** Unsubscribe this browser. Returns the endpoint it had, so the server can forget it. */
export async function turnOff(): Promise<string | null> {
  const reg = await worker(1500);
  const sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
  if (!sub) return null;
  await sub.unsubscribe().catch(() => false);
  return sub.endpoint;
}
