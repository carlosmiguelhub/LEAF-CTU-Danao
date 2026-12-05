"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { adminState, clearIdle, requireStep, touchIdle } from "@/lib/auth/admin";
import { NOT_CONFIGURED_MESSAGE } from "@/lib/auth/config";
import { sessionIdOf } from "@/lib/auth/idle";
import { ADMIN_LIMITS, adminKeys, clientIp, lockMessage } from "@/lib/auth/limits";
import { enrollSchema, fieldErrors, newPasswordSchema, signInSchema, verifySchema } from "@/lib/auth/schemas";
import { STEP_PATH } from "@/lib/auth/steps";
import { adminAuthClient, isAuthConfigured } from "@/lib/auth/supabase";
import { clearFailures, lockedUntil, recordFailure } from "@/lib/auth/throttle";
import { db } from "@/lib/db/server";

/** What a sign-in form shows after a failed submit. Passwords are never sent back. */
export type FormState = { error?: string; fields?: Record<string, string>; email?: string };

const WRONG_CODE = "That code didn't work. Codes change every 30 seconds: check your phone's clock and try again.";

/** Step 1: email + password (the temporary one on a first sign-in). */
export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  if (!isAuthConfigured()) return { error: NOT_CONFIGURED_MESSAGE };
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  const typed = String(form.get("email") ?? "").slice(0, 200);
  if (!parsed.success) return { fields: fieldErrors(parsed.error), email: typed };
  const { email, password } = parsed.data;

  const ip = clientIp(await headers());
  const keys = { password: adminKeys.password(email, ip), ip: adminKeys.ip(ip) };
  const locked = await lockedUntil([keys.password, keys.ip]);
  if (locked) return { error: lockMessage(locked), email };

  const supabase = await adminAuthClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  const fail = async (message: string) => {
    const a = await recordFailure(keys.password, ADMIN_LIMITS.password);
    const b = await recordFailure(keys.ip, ADMIN_LIMITS.ip);
    const lock = a ?? b;
    return { error: lock ? lockMessage(lock) : message, email };
  };

  if (error || !data.session) return fail("Wrong email or password.");

  const { data: admin } = await db().from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) {
    // A Supabase user who isn't an SAO: signing in alone is not enough.
    await supabase.auth.signOut({ scope: "local" });
    await audit(data.user.id, "admin.sign_in_refused", email);
    return fail("This account can't sign in to the SAO site.");
  }

  await clearFailures(keys.password);
  const sessionId = sessionIdOf(data.session.access_token);
  if (!sessionId) throw new Error("Supabase returned a session without a session_id");
  await touchIdle(sessionId);

  const hasFactor = (data.user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified");
  redirect(hasFactor ? STEP_PATH.verify : STEP_PATH.enroll);
}

/** Where to go once 2FA is passed: choose a password first if the account still has a temporary one. */
async function afterSecondFactor(accessToken: string, userId: string) {
  const sessionId = sessionIdOf(accessToken);
  if (sessionId) await touchIdle(sessionId);
  await clearFailures(adminKeys.totp(userId));
  const state = await db().from("admins").select("must_choose_password").eq("user_id", userId).single();
  redirect(state.data?.must_choose_password === false ? STEP_PATH.ok : STEP_PATH.password);
}

/** Step 2 on a first sign-in: confirm the authenticator just added with one code. */
export async function confirmAuthenticator(_prev: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireStep("enroll");
  const parsed = enrollSchema.safeParse({ factorId: form.get("factorId"), code: form.get("code") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };

  const key = adminKeys.totp(user.id);
  const locked = await lockedUntil([key]);
  if (locked) return { error: lockMessage(locked) };

  const supabase = await adminAuthClient();
  const { data, error } = await supabase.auth.mfa.challengeAndVerify(parsed.data);
  if (error) {
    const lock = await recordFailure(key, ADMIN_LIMITS.totp);
    return { error: lock ? lockMessage(lock) : WRONG_CODE };
  }
  await audit(user.id, "admin.2fa_enrolled", user.email ?? null);
  await afterSecondFactor(data.access_token, user.id);
  return {};
}

/** Every later sign-in: the code from the authenticator. */
export async function verifyCode(_prev: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireStep("verify");
  const parsed = verifySchema.safeParse({ code: form.get("code") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };

  const key = adminKeys.totp(user.id);
  const locked = await lockedUntil([key]);
  if (locked) return { error: lockMessage(locked) };

  const factor = (user.factors ?? []).find((f) => f.factor_type === "totp" && f.status === "verified");
  if (!factor) redirect(STEP_PATH.enroll);

  const supabase = await adminAuthClient();
  const { data, error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: parsed.data.code });
  if (error) {
    const lock = await recordFailure(key, ADMIN_LIMITS.totp);
    return { error: lock ? lockMessage(lock) : WRONG_CODE };
  }
  await audit(user.id, "admin.sign_in", user.email ?? null);
  await afterSecondFactor(data.access_token, user.id);
  return {};
}

/** Step 3 on a first sign-in: replace the temporary password with their own (12+ characters). */
export async function choosePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const { user } = await requireStep("password");
  const parsed = newPasswordSchema.safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error) };

  const supabase = await adminAuthClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password")
      return { fields: { password: "Choose a password different from the temporary one." } };
    if (error.code === "weak_password") return { fields: { password: error.message } };
    return { error: "Couldn't save the new password. Try again." };
  }
  const { error: dbError } = await db().from("admins").update({ must_choose_password: false }).eq("user_id", user.id);
  if (dbError) throw new Error(`admins update: ${dbError.message}`);
  await audit(user.id, "admin.password_chosen", user.email ?? null);
  redirect(STEP_PATH.ok);
}

/** Sign out (also "Cancel" on the setup steps). */
export async function signOut(): Promise<void> {
  if (isAuthConfigured()) {
    const { user } = await adminState();
    const supabase = await adminAuthClient();
    await supabase.auth.signOut({ scope: "local" });
    if (user) await audit(user.id, "admin.sign_out", user.email ?? null);
  }
  await clearIdle();
  redirect(STEP_PATH.login);
}
