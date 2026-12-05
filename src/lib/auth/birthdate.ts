import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Birthdates are never stored: only HMAC-SHA256(BIRTHDATE_PEPPER, "YYYY-MM-DD"), hex (CLAUDE.md > Hard rules).
 * The import hashes them; first sign-in and forgot password (Phase 6) hash what the student picks and compare.
 * A leaked database alone can't be brute-forced without the pepper, which lives only in the server's env.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function hashBirthdate(isoDate: string, pepper: string): string {
  if (!ISO.test(isoDate)) throw new Error("birthdate must be YYYY-MM-DD");
  if (pepper.length < 32) throw new Error("BIRTHDATE_PEPPER must be at least 32 characters");
  return createHmac("sha256", pepper).update(isoDate).digest("hex");
}

/** Constant-time check of a typed birthdate against a stored hash. */
export function birthdateMatches(isoDate: string, storedHash: string | null, pepper: string): boolean {
  if (!storedHash || !ISO.test(isoDate)) return false;
  const a = Buffer.from(hashBirthdate(isoDate, pepper), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The pepper from the environment, or null while it is still a placeholder. */
export function readPepper(env: Record<string, string | undefined> = process.env): string | null {
  const v = env.BIRTHDATE_PEPPER;
  if (!v || /placeholder|change-me/i.test(v) || v.length < 32) return null;
  return v;
}
