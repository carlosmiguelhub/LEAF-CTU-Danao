/**
 * SAO sign-in limits (docs/SPEC.md > Sign-in security): 5 wrong passwords per email + IP, 20 per IP,
 * or 5 wrong 2FA codes per account lock for 15 minutes. Counted in login_attempts by the throttle_* SQL functions.
 */

export const LOCK_MINUTES = 15;

export const ADMIN_LIMITS = {
  /** Wrong passwords per email + IP. */
  password: 5,
  /** Wrong passwords per IP, any email. */
  ip: 20,
  /** Wrong authenticator codes per account. */
  totp: 5,
} as const;

export const adminKeys = {
  password: (email: string, ip: string) => `admin:${email.trim().toLowerCase()}:${ip}`,
  ip: (ip: string) => `admin-ip:${ip}`,
  totp: (userId: string) => `totp:${userId}`,
};

/**
 * The caller's IP from the proxy headers (Vercel sets x-forwarded-for; its first entry is the client).
 * "unknown" when absent, e.g. in local dev, so everyone on it shares one per-IP counter.
 */
export function clientIp(headers: { get(name: string): string | null }): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = first || headers.get("x-real-ip")?.trim();
  return ip && /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : "unknown";
}

/** "Too many tries. Try again in 12 minutes." */
export function lockMessage(lockedUntil: Date, now: Date = new Date()): string {
  const minutes = Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 60_000));
  return `Too many tries. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
