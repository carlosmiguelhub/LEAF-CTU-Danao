/**
 * Student sessions (docs/SPEC.md > Student accounts): a signed, httpOnly cookie, not Supabase Auth.
 * The cookie holds the student's row id, their session_version, when it was issued and when it was last
 * used, plus an HMAC with STUDENT_SESSION_SECRET. 2-hour idle timeout, 12-hour cap. requireStudent() also
 * checks session_version against the database, so logging out (which raises it) ends every copy at once.
 *
 * The same signer makes the short-lived "ticket" that carries a student from step 1 of activation or
 * forgot-password (ID + birthdate matched) to step 2 (set a password).
 * Web Crypto only: the proxy renews the idle clock with these functions.
 */

import { hmac, isPlaceholder, same } from "./webcrypto";

export const STUDENT_COOKIE = "leaf-student";
export const TICKET_COOKIE = "leaf-student-ticket";

export const IDLE_MS = 2 * 60 * 60_000;
export const CAP_MS = 12 * 60 * 60_000;
export const TICKET_MS = 10 * 60_000;
/** Re-sign the cookie at most once a minute, not on every request. */
export const RENEW_AFTER_MS = 60_000;

export type StudentSession = {
  /** students.id (the row, not the 7-digit Student ID). */
  sid: number;
  /** students.session_version when the session started. */
  v: number;
  /** Issued at (ms). */
  iat: number;
  /** Last used (ms). */
  seen: number;
};

export type TicketPurpose = "claim" | "reset";
export type Ticket = { sid: number; purpose: TicketPurpose; exp: number };

/** STUDENT_SESSION_SECRET, or null while it is a placeholder or shorter than 32 characters. */
export function readStudentSecret(env: Record<string, string | undefined> = process.env): string | null {
  const s = env.STUDENT_SESSION_SECRET;
  return isPlaceholder(s) || s!.length < 32 ? null : s!;
}

const COMMON = {
  path: "/",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
};
export const studentCookieOptions = { ...COMMON, maxAge: CAP_MS / 1000 };
export const ticketCookieOptions = { ...COMMON, maxAge: TICKET_MS / 1000 };

async function sign(kind: string, payload: object, secret: string): Promise<string> {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${await hmac(secret, `${kind}.${body}`)}`;
}

async function open(kind: string, value: string | undefined, secret: string): Promise<unknown> {
  if (!value || value.length > 600) return null;
  const [body, sig, extra] = value.split(".");
  if (!body || !sig || extra !== undefined) return null;
  if (!same(sig, await hmac(secret, `${kind}.${body}`))) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : null);

export const signStudentSession = (s: StudentSession, secret: string) => sign("s", s, secret);

export type SessionCheck = { status: "ok"; session: StudentSession } | { status: "expired" } | { status: "invalid" };

/** ok: signed by us, used in the last 2 hours and issued in the last 12. */
export async function readStudentSession(
  value: string | undefined,
  now: number,
  secret: string,
): Promise<SessionCheck> {
  const raw = (await open("s", value, secret)) as Record<string, unknown> | null;
  if (!raw) return { status: "invalid" };
  const sid = int(raw.sid);
  const v = int(raw.v);
  const iat = int(raw.iat);
  const seen = int(raw.seen);
  if (!sid || v === null || iat === null || seen === null) return { status: "invalid" };
  if (seen < iat || seen > now + 60_000) return { status: "invalid" }; // clock games
  if (now - iat > CAP_MS || now - seen > IDLE_MS) return { status: "expired" };
  return { status: "ok", session: { sid, v, iat, seen } };
}

/** A fresh session for a student who just signed in. */
export const newSession = (sid: number, version: number, now: number): StudentSession => ({
  sid,
  v: version,
  iat: now,
  seen: now,
});

/** The session with its idle clock renewed, or null when it was renewed less than a minute ago. */
export const renewed = (s: StudentSession, now: number): StudentSession | null =>
  now - s.seen >= RENEW_AFTER_MS ? { ...s, seen: now } : null;

export const signTicket = (sid: number, purpose: TicketPurpose, now: number, secret: string) =>
  sign("t", { sid, purpose, exp: now + TICKET_MS } satisfies Ticket, secret);

/** The step-1 ticket for this purpose, if it is ours and not expired. */
export async function readTicket(
  value: string | undefined,
  purpose: TicketPurpose,
  now: number,
  secret: string,
): Promise<Ticket | null> {
  const raw = (await open("t", value, secret)) as Record<string, unknown> | null;
  if (!raw || raw.purpose !== purpose) return null;
  const sid = int(raw.sid);
  const exp = int(raw.exp);
  if (!sid || exp === null || exp < now) return null;
  return { sid, purpose, exp };
}
