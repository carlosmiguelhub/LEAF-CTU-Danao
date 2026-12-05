/** Placeholder values from .env.example count as "not configured". */
const isPlaceholder = (v: string | undefined) => !v || /placeholder|your-project-ref|change-me/i.test(v);

export type DbConfig = { url: string; serviceRoleKey: string };

/** The Supabase URL and service-role key, or null while Supabase is still a placeholder (see CLAUDE.md). */
export function readDbConfig(env: Record<string, string | undefined> = process.env): DbConfig | null {
  const url = env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (isPlaceholder(url) || isPlaceholder(serviceRoleKey)) return null;
  return { url: url!, serviceRoleKey: serviceRoleKey! };
}

export class DbNotConfiguredError extends Error {
  constructor() {
    super("Supabase is not configured yet: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.");
    this.name = "DbNotConfiguredError";
  }
}
