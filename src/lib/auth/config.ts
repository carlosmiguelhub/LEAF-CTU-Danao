/** Placeholder values from .env.example count as "not configured". */
const isPlaceholder = (v: string | undefined) => !v || /placeholder|your-project-ref|change-me/i.test(v);

export type AuthConfig = {
  /** Supabase project URL. */
  url: string;
  /** The anon key: only used server-side, to talk to Supabase Auth with the admin's own session. */
  anonKey: string;
  /** Signs the 30-minute idle cookie. 32+ characters. */
  idleSecret: string;
};

/** What SAO sign-in needs, or null while Supabase is still a placeholder (see CLAUDE.md). */
export function readAuthConfig(env: Record<string, string | undefined> = process.env): AuthConfig | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL ?? env.SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const idleSecret = env.ADMIN_SESSION_SECRET;
  if (isPlaceholder(url) || isPlaceholder(anonKey) || isPlaceholder(idleSecret)) return null;
  if (idleSecret!.length < 32) return null;
  return { url: url!, anonKey: anonKey!, idleSecret: idleSecret! };
}

export const NOT_CONFIGURED_MESSAGE =
  "SAO sign-in isn't available yet: Supabase is not configured. Set the Supabase keys and ADMIN_SESSION_SECRET in .env.local.";

/**
 * Supabase Auth cookies for the SAO only: limited to /admin, httpOnly (the browser never uses Supabase),
 * and capped at 12 hours on top of the 30-minute idle timeout.
 */
export const ADMIN_COOKIE_OPTIONS = {
  path: "/admin",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 12 * 60 * 60,
};
