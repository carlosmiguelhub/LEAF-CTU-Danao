import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { isDbConfigured } from "@/lib/db/server";
import { db } from "@/lib/db/server";
import { reportName } from "@/modules/sast/scoring";
import {
  STUDENT_COOKIE,
  TICKET_COOKIE,
  type TicketPurpose,
  newSession,
  readStudentSecret,
  readStudentSession,
  readTicket,
  signStudentSession,
  signTicket,
  studentCookieOptions,
  ticketCookieOptions,
} from "./student-session";

/** The signed-in student, as every student page and action sees them. */
export type Student = {
  id: number;
  studentId: string;
  name: string;
  firstName: string;
  lastName: string;
  college: { code: string; name: string };
};

type Row = {
  id: number;
  student_id: string;
  last_name: string;
  first_name: string;
  middle_initial: string | null;
  suffix: string | null;
  claimed_at: string | null;
  session_version: number;
  colleges: { code: string; name: string } | null;
};

export const STUDENT_NOT_CONFIGURED =
  "Sign-in isn't available yet: the database and STUDENT_SESSION_SECRET are not set up. Please try again later.";

/** Student sign-in needs the database and a real STUDENT_SESSION_SECRET. */
export const isStudentSignInConfigured = () => isDbConfigured() && readStudentSecret() !== null;

const toStudent = (r: Row): Student => ({
  id: r.id,
  studentId: r.student_id,
  name: `${reportName(r)}${r.suffix ? ` ${r.suffix}` : ""}`,
  firstName: r.first_name,
  lastName: r.last_name,
  college: r.colleges ?? { code: "", name: "" },
});

/**
 * The student whose cookie is valid (signed, under 2 h idle and 12 h total) and whose session_version still
 * matches, or null. Cached per request; every student route runs per request.
 */
export const currentStudent = cache(async (): Promise<Student | null> => {
  await connection();
  const secret = readStudentSecret();
  if (!secret || !isDbConfigured()) return null;
  const check = await readStudentSession((await cookies()).get(STUDENT_COOKIE)?.value, Date.now(), secret);
  if (check.status !== "ok") return null;
  const { data, error } = await db()
    .from("students")
    .select(
      "id, student_id, last_name, first_name, middle_initial, suffix, claimed_at, session_version, colleges(code, name)",
    )
    .eq("id", check.session.sid)
    .maybeSingle();
  if (error) throw new Error(`student: ${error.message}`);
  const row = data as unknown as Row | null;
  if (!row || !row.claimed_at || row.session_version !== check.session.v) return null;
  return toStudent(row);
});

/** Every student page and action starts here. No valid session: to the sign-in page. */
export async function requireStudent(): Promise<Student> {
  const s = await currentStudent();
  if (!s) redirect("/login");
  return s;
}

const secretOrThrow = () => {
  const s = readStudentSecret();
  if (!s) throw new Error(STUDENT_NOT_CONFIGURED);
  return s;
};

/** Signs the student in (server actions only: pages can't set cookies). */
export async function startStudentSession(studentRowId: number, sessionVersion: number): Promise<void> {
  const value = await signStudentSession(newSession(studentRowId, sessionVersion, Date.now()), secretOrThrow());
  (await cookies()).set(STUDENT_COOKIE, value, studentCookieOptions);
}

export async function endStudentSession(): Promise<void> {
  (await cookies()).delete({ name: STUDENT_COOKIE, path: "/" });
}

/** Step 1 passed (ID + birthdate): a 10-minute ticket for step 2. */
export async function giveTicket(studentRowId: number, purpose: TicketPurpose): Promise<void> {
  const value = await signTicket(studentRowId, purpose, Date.now(), secretOrThrow());
  (await cookies()).set(TICKET_COOKIE, value, ticketCookieOptions);
}

/** The step-2 ticket's student row id, or null when there is none, it expired, or it is for the other flow. */
export async function ticketStudent(purpose: TicketPurpose): Promise<number | null> {
  await connection(); // per request, never prerendered (the secret may be missing at build time)
  const secret = readStudentSecret();
  if (!secret) return null;
  const t = await readTicket((await cookies()).get(TICKET_COOKIE)?.value, purpose, Date.now(), secret);
  return t?.sid ?? null;
}

export async function dropTicket(): Promise<void> {
  (await cookies()).delete({ name: TICKET_COOKIE, path: "/" });
}

export type SignInMethod = "birthdate" | "last_name";

/** settings.student_sign_in_method: birthdate (default) or last name when MIS can't share birthdates. */
export async function signInMethod(): Promise<SignInMethod> {
  const { data, error } = await db().from("settings").select("value").eq("key", "student_sign_in_method").maybeSingle();
  if (error) throw new Error(`settings: ${error.message}`);
  return data?.value === "last_name" ? "last_name" : "birthdate";
}

/** The student's section codes in the current semester ("BSIT 3A Day"). */
export async function currentSections(studentRowId: number): Promise<string[]> {
  const { data, error } = await db()
    .from("student_sections")
    .select("sections!inner(code, semesters!inner(is_current))")
    .eq("student_id", studentRowId)
    .eq("sections.semesters.is_current", true);
  if (error) throw new Error(`sections: ${error.message}`);
  return (data as unknown as { sections: { code: string } }[]).map((r) => r.sections.code).sort();
}
