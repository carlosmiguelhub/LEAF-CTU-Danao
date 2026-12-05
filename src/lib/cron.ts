import { timingSafeEqual } from "node:crypto";

/**
 * Scheduled jobs (vercel.json "crons") call /api/cron/* with `Authorization: Bearer <CRON_SECRET>`.
 * No secret configured, or a short one, means no job runs: the route answers 401.
 */
export function cronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || secret.startsWith("placeholder")) return false;
  const a = Buffer.from(header ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
