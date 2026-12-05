/**
 * The SAO's 30-minute idle timeout (docs/SPEC.md). A small httpOnly cookie holds "<session id>.<last seen ms>"
 * plus an HMAC, so it can't be forged or moved to another session. The proxy renews it on every /admin request;
 * requireAdmin() refuses a session whose cookie is missing, stale or signed for another session.
 * Web Crypto only, so it runs in the proxy and in server code alike.
 */

import { ADMIN_COOKIE_OPTIONS } from "./config";

export const IDLE_COOKIE = "leaf-admin-seen";
export const IDLE_MINUTES = 30;
const IDLE_MS = IDLE_MINUTES * 60_000;

const enc = new TextEncoder();

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Buffer.from(sig).toString("base64url");
}

/** Constant-time string comparison. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signSeen(sessionId: string, nowMs: number, secret: string): Promise<string> {
  const body = `${sessionId}.${nowMs}`;
  return `${body}.${await hmac(secret, body)}`;
}

export type SeenStatus = "fresh" | "expired" | "invalid";

/** fresh: seen within 30 minutes by this session. expired: older. invalid: missing, tampered or another session. */
export async function checkSeen(
  value: string | undefined,
  sessionId: string,
  nowMs: number,
  secret: string,
): Promise<SeenStatus> {
  if (!value) return "invalid";
  const parts = value.split(".");
  if (parts.length !== 3) return "invalid";
  const [sid, ms, sig] = parts as [string, string, string];
  if (sid !== sessionId || !/^\d{1,15}$/.test(ms)) return "invalid";
  if (!same(sig, await hmac(secret, `${sid}.${ms}`))) return "invalid";
  const seen = Number(ms);
  if (seen > nowMs + 60_000) return "invalid"; // from the future: clock games
  return nowMs - seen <= IDLE_MS ? "fresh" : "expired";
}

/** The session_id claim of a Supabase access token. Only for a token Supabase just issued or verified. */
export function sessionIdOf(accessToken: string): string | null {
  const payload = accessToken.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { session_id?: unknown };
    return typeof claims.session_id === "string" ? claims.session_id : null;
  } catch {
    return null;
  }
}

/** Same scope and lifetime as the Supabase Auth cookies. */
export const idleCookieOptions = ADMIN_COOKIE_OPTIONS;
