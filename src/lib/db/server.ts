import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DbNotConfiguredError, readDbConfig } from "./config";

let client: SupabaseClient | null = null;

/**
 * The only way LEAF reaches the database. Server-only: the service-role key never reaches the browser,
 * and every caller must have passed requireAdmin() or requireStudent() first (except the sign-in steps and the
 * landing page, which reads only the open period's semester and dates).
 * Throws DbNotConfiguredError (at call time, never at import) while Supabase is a placeholder.
 */
export function db(): SupabaseClient {
  if (client) return client;
  const config = readDbConfig();
  if (!config) throw new DbNotConfiguredError();
  client = createClient(config.url, config.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export const isDbConfigured = () => readDbConfig() !== null;
