"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { audit } from "@/lib/audit";
import { birthdateMatches, readPepper } from "@/lib/auth/birthdate";
import { clientIp, lockMessage } from "@/lib/auth/limits";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  STUDENT_NOT_CONFIGURED,
  currentStudent,
  dropTicket,
  endStudentSession,
  giveTicket,
  isStudentSignInConfigured,
  requireStudent,
  signInMethod,
  startStudentSession,
  ticketStudent,
} from "@/lib/auth/student";
import {
  STUDENT_LIMITS,
  birthdateSchema,
  identitySchema,
  ipLimit,
  lastNameSchema,
  needsCaptcha,
  newPasswordSchema,
  sameLastName,
  sectionHint,
  signInSchema,
  studentKeys,
} from "@/lib/auth/student-rules";
import { clearFailures, failureCount, lockedUntil, recordFailure } from "@/lib/auth/throttle";
import { readTurnstile, verifyTurnstile } from "@/lib/auth/turnstile";
import { db } from "@/lib/db/server";
import { removeAllSubscriptions } from "@/modules/notifications/server";

/**
 * Student sign-in, activation (claim), forgot password, sign-out and change password (docs/SPEC.md >
 * Student accounts). Every wrong answer counts towards the lockouts; Turnstile is asked for after a few.
 */

/** What a student sign-in form shows after a failed submit. Passwords and birthdates are never sent back. */
export type StudentFormState = {
  error?: string;
  ok?: string;
  fields?: Record<string, string>;
  studentId?: string;
  /** Show the Turnstile widget on the next try. */
  captcha?: boolean;
};

const fieldErrors = (e: z.ZodError) => {
  const fields: Record<string, string> = {};
  for (const i of e.issues) fields[String(i.path.at(-1) ?? i.path[0] ?? "")] ??= i.message;
  return fields;
};

const typedId = (form: FormData) => String(form.get("student_id") ?? "").slice(0, 20);

type Keys = { device: string; ip: string };

/** Lock and captcha checks before looking at the answer. Returns a state to show, or the keys to count on. */
async function gate(
  studentId: string,
  form: FormData,
): Promise<{ state: StudentFormState } | { keys: Keys; ip: string }> {
  const ip = clientIp(await headers());
  const keys = { device: studentKeys.device(studentId, ip), ip: studentKeys.ip(ip) };
  const locked = await lockedUntil([keys.device, keys.ip]);
  if (locked) return { state: { error: lockMessage(locked), studentId } };

  const turnstile = readTurnstile();
  if (turnstile) {
    const [device, perIp] = await Promise.all([failureCount(keys.device), failureCount(keys.ip)]);
    if (needsCaptcha(true, device, perIp)) {
      const token = String(form.get("cf-turnstile-response") ?? "");
      if (!(await verifyTurnstile(token, ip, turnstile.secret))) {
        return {
          state: { error: "Tick the box to show you're not a robot, then try again.", captcha: true, studentId },
        };
      }
    }
  }
  return { keys, ip };
}

/** Count a wrong answer on both keys; the message becomes a lock notice once a limit is reached. */
async function wrong(keys: Keys, message: string, studentId: string): Promise<StudentFormState> {
  const captchaOn = readTurnstile() !== null;
  const a = await recordFailure(keys.device, STUDENT_LIMITS.device);
  const b = await recordFailure(keys.ip, ipLimit(captchaOn));
  const lock = a ?? b;
  const captcha = captchaOn && needsCaptcha(true, await failureCount(keys.device), await failureCount(keys.ip));
  return { error: lock ? lockMessage(lock) : message, studentId, captcha };
}

// ---- Sign in ------------------------------------------------------------------------------------------------

export async function signInStudent(_: StudentFormState, form: FormData): Promise<StudentFormState> {
  if (!isStudentSignInConfigured()) return { error: STUDENT_NOT_CONFIGURED };
  const parsed = signInSchema.safeParse({ student_id: form.get("student_id"), password: form.get("password") });
  if (!parsed.success) return { fields: fieldErrors(parsed.error), studentId: typedId(form) };
  const { student_id, password } = parsed.data;

  const g = await gate(student_id, form);
  if ("state" in g) return g.state;

  const { data, error } = await db()
    .from("students")
    .select("id, password_hash, claimed_at, session_version")
    .eq("student_id", student_id)
    .maybeSingle();
  if (error) throw new Error(`student: ${error.message}`);

  const ok = data?.claimed_at ? await verifyPassword(password, data.password_hash) : await burnPasswordCheck(password);
  if (!ok || !data) {
    return wrong(g.keys, "Wrong Student ID or password. First time here? Activate your account below.", student_id);
  }

  await clearFailures(g.keys.device);
  await startStudentSession(data.id, data.session_version);
  redirect("/forms");
}

// ---- Step 1 of activation / forgot password: Student ID + birthdate (or last name) ---------------------------

const NEXT = { claim: "/activate/confirm", reset: "/forgot/new-password" } as const;

export async function checkIdentity(_: StudentFormState, form: FormData): Promise<StudentFormState> {
  if (!isStudentSignInConfigured()) return { error: STUDENT_NOT_CONFIGURED };
  const purpose = form.get("purpose") === "reset" ? "reset" : "claim";
  const method = await signInMethod();

  const id = identitySchema.safeParse({ student_id: form.get("student_id") });
  const answer =
    method === "birthdate"
      ? birthdateSchema.safeParse({ month: form.get("month"), day: form.get("day"), year: form.get("year") })
      : lastNameSchema.safeParse(form.get("last_name") ?? "");
  if (!id.success || !answer.success) {
    const fields = {
      ...(id.success ? {} : fieldErrors(id.error)),
      ...(answer.success
        ? {}
        : method === "birthdate"
          ? fieldErrors(answer.error)
          : { last_name: answer.error.issues[0]!.message }),
    };
    return { fields, studentId: typedId(form) };
  }
  const studentId = id.data.student_id;

  const pepper = readPepper();
  if (method === "birthdate" && !pepper) return { error: STUDENT_NOT_CONFIGURED, studentId };

  const g = await gate(studentId, form);
  if ("state" in g) return g.state;

  const { data, error } = await db()
    .from("students")
    .select("id, last_name, birthdate_hash, claimed_at")
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw new Error(`student: ${error.message}`);

  const matches =
    !!data &&
    (method === "birthdate"
      ? birthdateMatches(answer.data, data.birthdate_hash, pepper!)
      : sameLastName(answer.data, data.last_name));
  if (!matches) {
    return wrong(
      g.keys,
      method === "birthdate"
        ? "That Student ID and birthdate don't match our records. Check both. If they're right, your birthdate may not be on file yet: tell the SAO."
        : "That Student ID and last name don't match our records. Check both, or tell the SAO.",
      studentId,
    );
  }
  await clearFailures(g.keys.device);

  if (purpose === "claim" && data.claimed_at) {
    return {
      error: "This account is already activated. Sign in with your password, or use Forgot password.",
      studentId,
    };
  }
  if (purpose === "reset" && !data.claimed_at) {
    return { error: "This account isn't activated yet. Use Activate your account instead.", studentId };
  }

  await giveTicket(data.id, purpose);
  const s = sectionHint(form.get("s"));
  redirect(s ? `${NEXT[purpose]}?s=${encodeURIComponent(s)}` : NEXT[purpose]);
}

// ---- Step 2: choose a password -------------------------------------------------------------------------------

async function ticketed(purpose: "claim" | "reset") {
  const sid = await ticketStudent(purpose);
  if (!sid) return null;
  const { data, error } = await db().from("students").select("id, student_id, claimed_at").eq("id", sid).maybeSingle();
  if (error) throw new Error(`student: ${error.message}`);
  return data;
}

const EXPIRED: StudentFormState = {
  error: "That took more than 10 minutes, so we need to check your Student ID and birthdate again.",
};

/** Activation step 2: name and section confirmed on screen, privacy consent, password. Signs the student in. */
export async function completeActivation(_: StudentFormState, form: FormData): Promise<StudentFormState> {
  const student = await ticketed("claim");
  if (!student) return EXPIRED;
  if (student.claimed_at) return { error: "This account is already activated. Sign in with your password." };

  const fields: Record<string, string> = {};
  if (form.get("consent") !== "on") fields.consent = "Read the privacy notice and tick the box to continue.";
  const pw = newPasswordSchema(student.student_id).safeParse({
    password: form.get("password"),
    confirm: form.get("confirm"),
  });
  if (!pw.success) Object.assign(fields, fieldErrors(pw.error));
  if (Object.keys(fields).length) return { fields };

  const hash = await hashPassword(pw.data!.password);
  const { data: version, error } = await db().rpc("claim_student", { p_student: student.id, p_password_hash: hash });
  if (error) throw new Error(`claim_student: ${error.message}`);
  if (version === null) return { error: "This account is already activated. Sign in with your password." };

  await audit(`student:${student.id}`, "student.claim", String(student.id));
  await dropTicket();
  await startStudentSession(student.id, Number(version));
  redirect("/forms");
}

/** Forgot password step 2: a new password ends every old session and signs this one in. */
export async function completeReset(_: StudentFormState, form: FormData): Promise<StudentFormState> {
  const student = await ticketed("reset");
  if (!student) return EXPIRED;
  const pw = newPasswordSchema(student.student_id).safeParse({
    password: form.get("password"),
    confirm: form.get("confirm"),
  });
  if (!pw.success) return { fields: fieldErrors(pw.error) };

  const hash = await hashPassword(pw.data.password);
  const { data: version, error } = await db().rpc("reset_student_password", {
    p_student: student.id,
    p_password_hash: hash,
  });
  if (error) throw new Error(`reset_student_password: ${error.message}`);
  if (version === null) return { error: "This account isn't activated yet. Use Activate your account instead." };

  await audit(`student:${student.id}`, "student.password_reset", String(student.id));
  await dropTicket();
  await startStudentSession(student.id, Number(version));
  redirect("/forms");
}

// ---- Signed in -------------------------------------------------------------------------------------------------

/** Logging out raises session_version, which ends every copy of the session (other phones, shared PCs). */
export async function signOutStudent(): Promise<void> {
  const s = await currentStudent();
  if (s) {
    const { error } = await db().rpc("bump_student_session", { p_student: s.id });
    if (error) throw new Error(`bump_student_session: ${error.message}`);
    // The session ends on every phone, so reminders stop on every phone: a borrowed phone never gets them.
    await removeAllSubscriptions(s.id);
  }
  await endStudentSession();
  redirect("/login");
}

/** Profile > Change password: the current one first. Other sessions end; this one continues. */
export async function changeStudentPassword(_: StudentFormState, form: FormData): Promise<StudentFormState> {
  const s = await requireStudent();
  const g = await gate(s.studentId, form);
  if ("state" in g) return { ...g.state, studentId: undefined };

  const current = String(form.get("current") ?? "");
  const { data, error } = await db().from("students").select("password_hash").eq("id", s.id).single();
  if (error) throw new Error(`student: ${error.message}`);
  if (!current || !(await verifyPassword(current, data.password_hash))) {
    const WRONG = "That isn't your current password.";
    const state = await wrong(g.keys, WRONG, s.studentId);
    // A plain wrong answer belongs to the field; a lock notice to the whole form.
    return state.error === WRONG
      ? { fields: { current: WRONG }, captcha: state.captcha }
      : { error: state.error, captcha: state.captcha };
  }
  await clearFailures(g.keys.device);

  const pw = newPasswordSchema(s.studentId).safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!pw.success) return { fields: fieldErrors(pw.error) };

  const { data: version, error: e2 } = await db().rpc("reset_student_password", {
    p_student: s.id,
    p_password_hash: await hashPassword(pw.data.password),
  });
  if (e2 || version === null) throw new Error(`reset_student_password: ${e2?.message ?? "not claimed"}`);
  await audit(`student:${s.id}`, "student.password_change", String(s.id));
  await startStudentSession(s.id, Number(version));
  return { ok: "Password changed. You stay signed in here; every other device was signed out." };
}
