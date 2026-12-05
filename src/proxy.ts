import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE_OPTIONS, readAuthConfig } from "@/lib/auth/config";
import { IDLE_COOKIE, checkSeen, idleCookieOptions, signSeen } from "@/lib/auth/idle";
import { STEP_PATH } from "@/lib/auth/steps";

/**
 * Runs before every /admin request:
 * 1. refreshes the SAO's Supabase session and writes the new tokens back (pages can't write cookies);
 * 2. enforces the 30-minute idle timeout: a stale session is signed out and sent to the sign-in page,
 *    a live one gets its idle clock renewed.
 * This is housekeeping only. The real gate is requireAdmin() in every page, layout and action.
 */
export async function proxy(request: NextRequest) {
  const config = readAuthConfig();
  if (!config) return NextResponse.next(); // Supabase is a placeholder: the sign-in page explains.

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.anonKey, {
    cookieOptions: ADMIN_COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const sessionId = data?.claims?.session_id;
  if (typeof sessionId !== "string") return response; // not signed in

  // The sign-in page starts a new clock itself (a fresh password sign-in), so leave it alone.
  if (request.nextUrl.pathname === "/admin/login") return response;

  const now = Date.now();
  const status = await checkSeen(request.cookies.get(IDLE_COOKIE)?.value, sessionId, now, config.idleSecret);
  if (status !== "fresh") {
    await supabase.auth.signOut({ scope: "local" });
    const to = NextResponse.redirect(new URL(STEP_PATH.idle, request.url));
    for (const c of response.cookies.getAll()) to.cookies.set(c);
    to.cookies.delete({ name: IDLE_COOKIE, path: "/admin" });
    return to;
  }

  response.cookies.set(IDLE_COOKIE, await signSeen(sessionId, now, config.idleSecret), idleCookieOptions);
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
