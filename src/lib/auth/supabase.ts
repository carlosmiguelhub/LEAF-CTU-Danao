import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { DbNotConfiguredError } from "@/lib/db/config";
import { ADMIN_COOKIE_OPTIONS, type AuthConfig, readAuthConfig } from "./config";

export function authConfig(): AuthConfig {
  const config = readAuthConfig();
  if (!config) throw new DbNotConfiguredError();
  return config;
}

export const isAuthConfigured = () => readAuthConfig() !== null;

/**
 * Supabase Auth with the SAO's own session, for server components and server actions. Create one per request.
 * Server components can't write cookies: the proxy (src/proxy.ts) refreshes tokens before they render.
 */
export async function adminAuthClient() {
  const { url, anonKey } = authConfig();
  const jar = await cookies();
  return createServerClient(url, anonKey, {
    cookieOptions: ADMIN_COOKIE_OPTIONS,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Called from a server component: the proxy has already refreshed the session for this request.
        }
      },
    },
  });
}
