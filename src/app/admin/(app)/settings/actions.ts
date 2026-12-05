"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/components/sao/ActionForm";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/admin";
import { ADMIN_LIMITS, adminKeys, clientIp, lockMessage } from "@/lib/auth/limits";
import { authConfig } from "@/lib/auth/supabase";
import { tempPassword } from "@/lib/auth/temp-password";
import { clearFailures, lockedUntil, recordFailure } from "@/lib/auth/throttle";
import { db } from "@/lib/db/server";
import { addAdminSchema, changePasswordSchema, profileSchema, signInMethodSchema } from "@/modules/settings/forms";

/**
 * Settings (docs/SPEC.md > SAO accounts, step 7): add, reset and remove SAO accounts, the SAO's own profile
 * and password, and the student sign-in method. Every SAO has the same rights. All of it is audit-logged.
 */

const PAGE = "/admin/settings";

const fieldErrors = (e: z.ZodError): ActionState => {
  const fields: Record<string, string> = {};
  for (const i of e.issues) fields[String(i.path[0] ?? "")] ??= i.message;
  return { error: "Check the highlighted fields.", fields };
};

const userId = z.uuid();

const SHOWN_ONCE =
  "Give it to them in person or by phone; it's shown only once. On their first sign-in they set up 2FA and choose their own password.";

/** Add an SAO: a Supabase Auth user with a temporary password, plus its admins row. */
export async function addAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = addAdminSchema.safeParse({
    email: form.get("email"),
    display_name: form.get("display_name"),
    title: form.get("title") ?? "",
  });
  if (!p.success) return fieldErrors(p.error);
  const password = tempPassword();
  const { data, error } = await db().auth.admin.createUser({ email: p.data.email, password, email_confirm: true });
  if (error) {
    if (error.code === "email_exists") return { fields: { email: "This email already has an account." } };
    throw new Error(`create user: ${error.message}`);
  }
  const { error: rowError } = await db().from("admins").insert({
    user_id: data.user.id,
    email: p.data.email,
    display_name: p.data.display_name,
    title: p.data.title,
    must_choose_password: true,
    created_by: admin.userId,
  });
  if (rowError) {
    await db().auth.admin.deleteUser(data.user.id); // never leave a sign-in with no admins row
    throw new Error(`admins row: ${rowError.message}`);
  }
  await audit(admin.userId, "admin.create", p.data.email, { display_name: p.data.display_name, title: p.data.title });
  revalidatePath(PAGE);
  return {
    ok: `${p.data.display_name} can sign in at /admin/login with ${p.data.email}. ${SHOWN_ONCE}`,
    secret: password,
  };
}

/**
 * Lost password or phone: a new temporary password and every authenticator removed. Any session they still
 * have is sent back through the sign-in steps (2FA setup, new password) on its next request.
 */
export async function resetAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const target = userId.safeParse(form.get("id"));
  if (!target.success) return { error: "That account couldn't be read. Reload the page." };
  if (target.data === admin.userId) return { error: "To change your own password, use My profile." };
  const { data: row, error } = await db()
    .from("admins")
    .select("email, display_name")
    .eq("user_id", target.data)
    .maybeSingle();
  if (error) throw new Error(`admins: ${error.message}`);
  if (!row) return { error: "This account no longer exists." };

  const password = tempPassword();
  const { error: pwError } = await db().auth.admin.updateUserById(target.data, { password });
  if (pwError) throw new Error(`reset password: ${pwError.message}`);
  const { data: factors, error: listError } = await db().auth.admin.mfa.listFactors({ userId: target.data });
  if (listError) throw new Error(`list factors: ${listError.message}`);
  for (const f of factors.factors) {
    const { error: delError } = await db().auth.admin.mfa.deleteFactor({ id: f.id, userId: target.data });
    if (delError) throw new Error(`remove factor: ${delError.message}`);
  }
  const { error: flagError } = await db()
    .from("admins")
    .update({ must_choose_password: true })
    .eq("user_id", target.data);
  if (flagError) throw new Error(`flag: ${flagError.message}`);
  await audit(admin.userId, "admin.reset", row.email, { factors_removed: factors.factors.length });
  revalidatePath(PAGE);
  return { ok: `${row.display_name}'s new temporary password is below. ${SHOWN_ONCE}`, secret: password };
}

/** Remove another SAO. The database keeps at least 2 accounts and writes the audit line. */
export async function removeAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const target = userId.safeParse(form.get("id"));
  if (!target.success) return { error: "That account couldn't be read. Reload the page." };
  const { error } = await db().rpc("remove_admin", { p_target: target.data, p_actor: admin.userId });
  if (error) {
    if (/at least 2|your own|not found/.test(error.message)) {
      return {
        error: /at least 2/.test(error.message)
          ? "LEAF keeps at least 2 SAO accounts, so a lost phone never locks everyone out. Add another first."
          : /your own/.test(error.message)
            ? "You can't remove your own account."
            : "This account no longer exists.",
      };
    }
    throw new Error(`remove admin: ${error.message}`);
  }
  // The admins row is gone, so this sign-in can no longer reach /admin; delete it from Supabase Auth too.
  const { error: authError } = await db().auth.admin.deleteUser(target.data);
  if (authError) throw new Error(`delete user: ${authError.message}`);
  revalidatePath(PAGE);
  redirect(PAGE);
}

/** My profile: the name and title shown in the top bar. */
export async function saveProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = profileSchema.safeParse({ display_name: form.get("display_name"), title: form.get("title") ?? "" });
  if (!p.success) return fieldErrors(p.error);
  const { error } = await db()
    .from("admins")
    .update({ display_name: p.data.display_name, title: p.data.title })
    .eq("user_id", admin.userId);
  if (error) throw new Error(`profile: ${error.message}`);
  await audit(admin.userId, "admin.update", admin.email, { display_name: p.data.display_name, title: p.data.title });
  revalidatePath("/admin", "layout");
  return { ok: "Saved." };
}

/** My password: the current one first (counted towards the sign-in lockout), then a new one of 12+. */
export async function changeOwnPassword(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = changePasswordSchema.safeParse({
    current: form.get("current"),
    password: form.get("password"),
    confirm: form.get("confirm"),
  });
  if (!p.success) return fieldErrors(p.error);

  const ip = clientIp(await headers());
  const key = adminKeys.password(admin.email, ip);
  const locked = await lockedUntil([key, adminKeys.ip(ip)]);
  if (locked) return { error: lockMessage(locked) };

  // Check the current password on a throwaway client, then end that extra session at once.
  const { url, anonKey } = authConfig();
  const check = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: wrong } = await check.auth.signInWithPassword({ email: admin.email, password: p.data.current });
  if (wrong) {
    const lock = await recordFailure(key, ADMIN_LIMITS.password);
    return lock ? { error: lockMessage(lock) } : { fields: { current: "That isn't your current password." } };
  }
  await check.auth.signOut({ scope: "local" });
  await clearFailures(key);

  const { error } = await db().auth.admin.updateUserById(admin.userId, { password: p.data.password });
  if (error) throw new Error(`change password: ${error.message}`);
  await audit(admin.userId, "admin.password_change", admin.email);
  return { ok: "Password changed. Use it next time you sign in." };
}

/** How students prove who they are at first sign-in and forgot password. Logged by the database. */
export async function setSignInMethod(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = signInMethodSchema.safeParse({ method: form.get("method") });
  if (!p.success) return fieldErrors(p.error);
  const { error } = await db().rpc("set_setting", {
    p_key: "student_sign_in_method",
    p_value: p.data.method,
    p_actor: admin.userId,
  });
  if (error) throw new Error(`setting: ${error.message}`);
  revalidatePath(PAGE);
  return {
    ok:
      p.data.method === "birthdate"
        ? "Students now confirm with their birthdate."
        : "Students now confirm with their last name. Switch back once MIS shares birthdates.",
  };
}
