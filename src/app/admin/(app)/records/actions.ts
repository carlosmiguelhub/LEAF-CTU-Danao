"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import type { ActionState } from "@/components/sao/ActionForm";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth/admin";
import { hashBirthdate, readPepper } from "@/lib/auth/birthdate";
import { type DbError, dbMessage } from "@/lib/db/errors";
import { db } from "@/lib/db/server";
import {
  classForm,
  collegeForm,
  formValues,
  instructorForm,
  newStudentForm,
  programForm,
  studentForm,
  subjectForm,
  voidForm,
} from "@/modules/records/forms";
import { safeBack, withoutEdit } from "@/modules/records/params";

/**
 * Hand edits on Records (docs/SPEC.md > Records). Every action: requireAdmin(), Zod on the FormData,
 * one audit line, then back to the list with the drawer closed. Rules that protect results (no deleting
 * a teacher with classes, a student who submitted) live in Postgres; their errors become sentences here.
 */

type Parsed<S extends z.ZodObject> =
  { data: z.output<S>; state?: undefined } | { data?: undefined; state: ActionState };

function parse<S extends z.ZodObject>(schema: S, form: FormData): Parsed<S> {
  const r = schema.safeParse(formValues(form, Object.keys(schema.shape)));
  if (r.success) return { data: r.data };
  const fields: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = String(issue.path[0] ?? "");
    fields[key] ??= issue.message;
  }
  return { state: { error: "Check the highlighted fields.", fields } };
}

/** The record id from a hidden field: a positive integer, or null for "new". */
const recordId = (form: FormData) => {
  const n = Number(form.get("id"));
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Where to go after a save or delete: the same Records list, drawer closed. */
const done = (form: FormData): never => {
  revalidatePath("/admin/records");
  redirect(withoutEdit(safeBack(form.get("back"))));
};

/** A known database refusal as a message; anything else is a bug and is thrown. */
function refused(error: DbError, what: { duplicate: string; inUse?: string }): ActionState {
  const message = dbMessage(error, what);
  if (message) return { error: message };
  throw new Error(error?.message ?? "database error");
}

const MISSING: ActionState = { error: "This record no longer exists. Close the drawer and search again." };

// ---- Instructors --------------------------------------------------------------------------------------------

export async function saveInstructor(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = parse(instructorForm, form);
  if (p.state) return p.state;
  const id = recordId(form);
  const dup = { duplicate: "This college already has an instructor with this name.", inUse: "Choose a college." };
  if (id) {
    const { data, error } = await db()
      .from("instructors")
      .update({ ...p.data, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id");
    if (error) return refused(error, dup);
    if (!data?.length) return MISSING;
    await audit(admin.userId, "instructor.update", String(id), p.data);
  } else {
    const { data, error } = await db().from("instructors").insert(p.data).select("id").single();
    if (error) return refused(error, dup);
    await audit(admin.userId, "instructor.create", String(data.id), p.data);
  }
  return done(form);
}

export async function deleteInstructor(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  if (!id) return MISSING;
  const { data, error } = await db().from("instructors").delete().eq("id", id).select("last_name, first_name");
  if (error)
    return refused(error, {
      duplicate: "",
      inUse: "This instructor still has classes. Delete or reassign the classes first.",
    });
  if (!data?.length) return MISSING;
  await audit(admin.userId, "instructor.delete", String(id), data[0]);
  return done(form);
}

// ---- Subjects -----------------------------------------------------------------------------------------------

export async function saveSubject(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = parse(subjectForm, form);
  if (p.state) return p.state;
  const id = recordId(form);
  const dup = { duplicate: "This college already has a subject with this course code.", inUse: "Choose a college." };
  if (id) {
    const { data, error } = await db()
      .from("subjects")
      .update({ ...p.data, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id");
    if (error) return refused(error, dup);
    if (!data?.length) return MISSING;
    await audit(admin.userId, "subject.update", String(id), p.data);
  } else {
    const { data, error } = await db().from("subjects").insert(p.data).select("id").single();
    if (error) return refused(error, dup);
    await audit(admin.userId, "subject.create", String(data.id), p.data);
  }
  return done(form);
}

export async function deleteSubject(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  if (!id) return MISSING;
  const { data, error } = await db().from("subjects").delete().eq("id", id).select("course_code, title");
  if (error)
    return refused(error, { duplicate: "", inUse: "Classes still use this subject. Delete those classes first." });
  if (!data?.length) return MISSING;
  await audit(admin.userId, "subject.delete", String(id), data[0]);
  return done(form);
}

// ---- Students -----------------------------------------------------------------------------------------------

/** The birthdate as its HMAC, or a field error when the server has no pepper to hash it with. */
function birthdateHash(iso: string | null): { hash?: string; state?: ActionState } {
  if (!iso) return {};
  const pepper = readPepper();
  if (!pepper) {
    return {
      state: {
        error: "Birthdates can't be saved yet: the server's BIRTHDATE_PEPPER is not set.",
        fields: { birthdate: "Leave this blank for now." },
      },
    };
  }
  return { hash: hashBirthdate(iso, pepper) };
}

export async function saveStudent(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  const dup = { duplicate: "A student with this Student ID already exists.", inUse: "Choose a college." };

  if (id) {
    const p = parse(studentForm, form);
    if (p.state) return p.state;
    const { birthdate, ...fields } = p.data;
    const b = birthdateHash(birthdate);
    if (b.state) return b.state;
    const change = { ...fields, ...(b.hash ? { birthdate_hash: b.hash } : {}), updated_at: new Date().toISOString() };
    const { data, error } = await db().from("students").update(change).eq("id", id).select("id");
    if (error) return refused(error, dup);
    if (!data?.length) return MISSING;
    // The audit line says the birthdate changed, never what it is.
    await audit(admin.userId, "student.update", String(id), { ...fields, birthdate: b.hash ? "changed" : "kept" });
  } else {
    const p = parse(newStudentForm, form);
    if (p.state) return p.state;
    const { birthdate, ...fields } = p.data;
    const b = birthdateHash(birthdate);
    if (b.state) return b.state;
    const { data, error } = await db()
      .from("students")
      .insert({ ...fields, birthdate_hash: b.hash ?? null })
      .select("id")
      .single();
    if (error) return refused(error, dup);
    await audit(admin.userId, "student.create", String(data.id), { ...fields, birthdate: b.hash ? "set" : "missing" });
  }
  return done(form);
}

export async function deleteStudent(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  if (!id) return MISSING;
  const { data, error } = await db().from("students").delete().eq("id", id).select("student_id");
  if (error) return refused(error, { duplicate: "" }); // P0001: has submitted forms
  if (!data?.length) return MISSING;
  await audit(admin.userId, "student.delete", String(id), data[0]);
  return done(form);
}

/** Back to unclaimed with every session ended (unclaim_student audits it). The drawer stays open. */
export async function resetStudentSignIn(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  if (!id) return MISSING;
  const { error } = await db().rpc("unclaim_student", { p_student: id, p_actor: admin.userId });
  if (error) return refused(error, { duplicate: "" });
  revalidatePath("/admin/records");
  return { ok: "Sign-in reset. The student signs in again with their Student ID and birthdate." };
}

/**
 * Void one submitted form with a reason. The form must belong to the student in the drawer. The database
 * stamps the time, writes the audit line, and frees the place so the student can rate the class again.
 */
export async function voidResponse(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = parse(voidForm, form);
  if (p.state) return p.state;
  const student = recordId(form);
  if (!student) return MISSING;

  const owned = await db()
    .from("responses")
    .select("id, enrolments!inner(student_id)")
    .eq("id", p.data.response_id)
    .eq("enrolments.student_id", student)
    .maybeSingle();
  if (owned.error) throw new Error(`void: ${owned.error.message}`);
  if (!owned.data) return { error: "That form isn't one of this student's." };

  const { data, error } = await db()
    .from("responses")
    .update({ voided_by: admin.userId, void_reason: p.data.reason })
    .eq("id", p.data.response_id)
    .is("voided_at", null)
    .select("id");
  if (error) return refused(error, { duplicate: "" });
  if (!data?.length) return { error: "This form was already voided." };
  revalidatePath("/admin/records");
  return { ok: "Form voided. It no longer counts in results." };
}

// ---- Colleges & programs ------------------------------------------------------------------------------------

export async function saveCollege(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = parse(collegeForm, form);
  if (p.state) return p.state;
  const id = recordId(form);
  const dup = { duplicate: "A college with this code already exists." };
  if (id) {
    const { data, error } = await db().from("colleges").update(p.data).eq("id", id).select("id");
    if (error) return refused(error, dup);
    if (!data?.length) return MISSING;
    await audit(admin.userId, "college.update", String(id), p.data);
  } else {
    const { data, error } = await db().from("colleges").insert(p.data).select("id").single();
    if (error) return refused(error, dup);
    await audit(admin.userId, "college.create", String(data.id), p.data);
  }
  return done(form);
}

export async function deleteCollege(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  if (!id) return MISSING;
  const { data, error } = await db().from("colleges").delete().eq("id", id).select("code");
  if (error)
    return refused(error, {
      duplicate: "",
      inUse: "This college still has programs, instructors, subjects or students. Move or delete them first.",
    });
  if (!data?.length) return MISSING;
  await audit(admin.userId, "college.delete", String(id), data[0]);
  return done(form);
}

export async function saveProgram(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = parse(programForm, form);
  if (p.state) return p.state;
  const id = recordId(form);
  const dup = { duplicate: "A program with this code already exists.", inUse: "Choose a college." };
  if (id) {
    const { data, error } = await db().from("programs").update(p.data).eq("id", id).select("id");
    if (error) return refused(error, dup);
    if (!data?.length) return MISSING;
    await audit(admin.userId, "program.update", String(id), p.data);
  } else {
    const { data, error } = await db().from("programs").insert(p.data).select("id").single();
    if (error) return refused(error, dup);
    await audit(admin.userId, "program.create", String(data.id), p.data);
  }
  return done(form);
}

export async function deleteProgram(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  if (!id) return MISSING;
  const { data, error } = await db().from("programs").delete().eq("id", id).select("code");
  if (error)
    return refused(error, { duplicate: "", inUse: "Sections still use this program, so it can't be deleted." });
  if (!data?.length) return MISSING;
  await audit(admin.userId, "program.delete", String(id), data[0]);
  return done(form);
}

// ---- Classes ------------------------------------------------------------------------------------------------

/** Add one class. The section is created if needed; its block students are enrolled by the database. */
export async function createClass(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = parse(classForm, form);
  if (p.state) return p.state;
  const { semester_id, section, subject_id, instructor_id } = p.data;

  const program = await db().from("programs").select("id").eq("code", section.program).maybeSingle();
  if (program.error) throw new Error(`program: ${program.error.message}`);
  if (!program.data) {
    return {
      fields: { section: `There is no program ${section.program}. Add it on Colleges & Programs first.` },
    };
  }

  const sec = await db().rpc("ensure_section", {
    p_semester: semester_id,
    p_program: program.data.id,
    p_year: section.year,
    p_block: section.block,
    p_shift: section.shift,
  });
  if (sec.error) return refused(sec.error, { duplicate: "", inUse: "That term no longer exists." });

  const { data, error } = await db()
    .from("classes")
    .insert({ semester_id, section_id: sec.data as number, subject_id, instructor_id })
    .select("id")
    .single();
  if (error)
    return refused(error, {
      duplicate: "This instructor already teaches this subject to this section this term.",
      inUse: "Choose a subject and an instructor from the lists.",
    });
  await audit(admin.userId, "class.create", String(data.id), { semester_id, section, subject_id, instructor_id });
  return done(form);
}

export async function deleteClass(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = recordId(form);
  if (!id) return MISSING;
  const { data, error } = await db()
    .from("classes")
    .delete()
    .eq("id", id)
    .select("semester_id, section_id, subject_id, instructor_id");
  if (error)
    return refused(error, {
      duplicate: "",
      inUse: "This class is in an evaluation period, so it stays for the results. It can't be deleted.",
    });
  if (!data?.length) return MISSING;
  await audit(admin.userId, "class.delete", String(id), data[0]);
  return done(form);
}
