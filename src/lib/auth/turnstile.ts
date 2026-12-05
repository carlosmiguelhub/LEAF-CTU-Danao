import { isPlaceholder } from "./webcrypto";

/**
 * Cloudflare Turnstile (docs/SPEC.md > Sign-in security): asked for after repeated wrong tries.
 * Off while the keys are placeholders; the per-IP limit is then lower (student-rules.ts ipLimit).
 */

export type TurnstileConfig = { siteKey: string; secret: string };

export function readTurnstile(env: Record<string, string | undefined> = process.env): TurnstileConfig | null {
  const siteKey = env.TURNSTILE_SITE_KEY;
  const secret = env.TURNSTILE_SECRET_KEY;
  if (isPlaceholder(siteKey) || isPlaceholder(secret)) return null;
  return { siteKey: siteKey!, secret: secret! };
}

/** Asks Cloudflare whether the widget's token is good. Any failure, including a network one, is a no. */
export async function verifyTurnstile(
  token: string,
  ip: string,
  secret: string,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip !== "unknown") body.set("remoteip", ip);
  try {
    const res = await fetcher("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: unknown };
    return data.success === true;
  } catch {
    return false;
  }
}
