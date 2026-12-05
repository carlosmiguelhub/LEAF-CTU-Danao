import "server-only";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { db } from "@/lib/db/server";
import { IDLE_COOKIE, checkSeen, idleCookieOptions, signSeen } from "./idle";
import { type AdminStep, STEP_PATH, nextStep } from "./steps";
import { adminAuthClient, authConfig, isAuthConfigured } from "./supabase";

export type Admin = {
  userId: string;
  email: string;
  displayName: string;
  /** Display label only ("SAST Focal Person"); every SAO has the same rights. */
  title: string | null;
  mustChoosePassword: boolean;
};

export type AdminState = {
  step: AdminStep;
  user: User | null;
  admin: Admin | null;
  sessionId: string | null;
};

const SIGNED_OUT: AdminState = { step: "login", user: null, admin: null, sessionId: null };

async function findAdmin(userId: string): Promise<Admin | null> {
  const { data, error } = await db()
    .from("admins")
    .select("user_id, email, display_name, title, must_choose_password")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`admins lookup: ${error.message}`);
  if (!data) return null;
  return {
    userId: data.user_id,
    email: data.email,
    displayName: data.display_name,
    title: data.title,
    mustChoosePassword: data.must_choose_password,
  };
}

/**
 * Where this request's SAO session stands (see steps.ts). Cached per request, so the layout, the page and
 * an action can all ask without extra round trips.
 */
export const adminState = cache(async (): Promise<AdminState> => {
  // Always per request, never prerendered: a build made before Supabase was configured must not bake in a redirect.
  await connection();
  if (!isAuthConfigured()) return SIGNED_OUT;
  const supabase = await adminAuthClient();

  // getUser() asks Supabase Auth, so a forged or revoked token is caught here, and the factors are current.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return SIGNED_OUT;
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims || claims.sub !== user.id) return SIGNED_OUT;

  const sessionId = typeof claims.session_id === "string" ? claims.session_id : null;
  const seen = (await cookies()).get(IDLE_COOKIE)?.value;
  const idle = !sessionId || (await checkSeen(seen, sessionId, Date.now(), authConfig().idleSecret)) !== "fresh";

  const admin = await findAdmin(user.id);
  const step = nextStep({
    signedIn: true,
    idle,
    isAdmin: admin !== null,
    hasFactor: (user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified"),
    aal: typeof claims.aal === "string" ? claims.aal : null,
    mustChoosePassword: admin?.mustChoosePassword ?? true,
  });
  return { step, user, admin, sessionId };
});

/**
 * The gate for every SAO page and action: signed in, in the admins table, past 2FA (aal2), own password chosen,
 * active in the last 30 minutes. Anything else is redirected to the step it still needs.
 */
export async function requireAdmin(): Promise<Admin> {
  const state = await adminState();
  if (state.step !== "ok" || !state.admin) redirect(STEP_PATH[state.step]);
  return state.admin;
}

/** For the sign-in pages: be on exactly this step, or go to the one that applies. */
export async function requireStep(step: Exclude<AdminStep, "ok" | "login" | "idle" | "refused">) {
  const state = await adminState();
  if (state.step !== step) redirect(STEP_PATH[state.step]);
  return state as AdminState & { user: User; admin: Admin; sessionId: string };
}

/** Starts or renews the idle clock for a session. Server actions only (cookies are read-only in pages). */
export async function touchIdle(sessionId: string): Promise<void> {
  const value = await signSeen(sessionId, Date.now(), authConfig().idleSecret);
  (await cookies()).set(IDLE_COOKIE, value, idleCookieOptions);
}

export async function clearIdle(): Promise<void> {
  (await cookies()).delete({ name: IDLE_COOKIE, path: "/admin" });
}
