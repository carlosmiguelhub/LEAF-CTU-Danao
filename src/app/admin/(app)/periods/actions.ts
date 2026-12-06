"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/components/sao/ActionForm";
import { requireAdmin } from "@/lib/auth/admin";
import { type DbError, dbMessage } from "@/lib/db/errors";
import { db } from "@/lib/db/server";
import { noticesAfterOpen } from "@/modules/notifications/server";
import { editPeriodForm, manilaDayEnd, manilaDayStart, newPeriodForm, periodValues } from "@/modules/periods/forms";

/**
 * Evaluation periods (docs/SPEC.md > Sessions). The rules — one per semester, one open at a time, colleges
 * fixed once open, cancel only before a submit — are in Postgres, which also writes the audit lines.
 */

const PAGE = "/admin/periods";

const fieldErrors = (e: z.ZodError): ActionState => {
  const fields: Record<string, string> = {};
  for (const issue of e.issues) fields[String(issue.path[0] ?? "")] ??= issue.message;
  return { error: "Check the highlighted fields.", fields };
};

const periodId = (form: FormData) => {
  const n = Number(form.get("id"));
  return Number.isInteger(n) && n > 0 ? n : null;
};

function refused(error: DbError): ActionState {
  const message = dbMessage(error, {
    duplicate: "Another period is already open. Close it before opening this one.",
    inUse: "Choose colleges from the list.",
  });
  if (message) return { error: message };
  throw new Error(error?.message ?? "database error");
}

/** The sidebar pill and the dashboard show the active period, so refresh the whole admin layout. */
const refresh = () => revalidatePath("/admin", "layout");

const MISSING: ActionState = { error: "This period no longer exists." };

export async function createPeriod(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = newPeriodForm.safeParse(periodValues(form));
  if (!p.success) return fieldErrors(p.error);
  const { data, error } = await db().rpc("create_period", {
    p_year: p.data.academic_year,
    p_term: p.data.term,
    p_colleges: p.data.colleges,
    p_opens: manilaDayStart(p.data.opens),
    p_closes: manilaDayEnd(p.data.closes),
    p_actor: admin.userId,
  });
  if (error) return refused(error);
  refresh();
  redirect(`${PAGE}?edit=${Number(data)}`);
}

export async function updatePeriod(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = periodId(form);
  if (!id) return MISSING;
  const p = editPeriodForm.safeParse(periodValues(form));
  if (!p.success) return fieldErrors(p.error);
  const { error } = await db().rpc("update_period", {
    p_period: id,
    p_colleges: p.data.colleges,
    p_opens: manilaDayStart(p.data.opens),
    p_closes: manilaDayEnd(p.data.closes),
    p_actor: admin.userId,
  });
  if (error) return refused(error);
  refresh();
  return { ok: "Saved." };
}

/** Draft -> open: freezes the classes of the chosen colleges. Students can rate from the start date. */
export async function openPeriod(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = periodId(form);
  if (!id) return MISSING;
  const { data, error } = await db().rpc("open_period", { p_period: id, p_actor: admin.userId });
  if (error) return refused(error);
  refresh();
  // Students hear about it: in the bell now, on their phones now (by day) or at 8 AM. Never blocks the open.
  let told = "";
  try {
    await noticesAfterOpen();
  } catch (e) {
    console.error("notices after open", e);
    told = " Students could not be notified yet; the 8 AM reminder job will try again.";
  }
  return { ok: `Open. ${Number(data).toLocaleString()} classes can now be rated.${told}` };
}

/** Open -> closed: no more answers; each class's report details are frozen. Results are final. */
export async function closePeriod(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = periodId(form);
  if (!id) return MISSING;
  const { error } = await db().rpc("close_period", { p_period: id, p_actor: admin.userId });
  if (error) return refused(error);
  refresh();
  return { ok: "Closed. Results for this period are now final." };
}

/** A mistaken period, while nothing is submitted. Its classes are freed for a new period. */
export async function cancelPeriod(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = periodId(form);
  if (!id) return MISSING;
  const { error } = await db().rpc("cancel_period", { p_period: id, p_actor: admin.userId });
  if (error) return refused(error);
  refresh();
  redirect(PAGE);
}

export async function setCurrentSemester(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = z.coerce.number().int().positive().safeParse(form.get("semester"));
  if (!p.success) return { fields: { semester: "Choose a semester." } };
  const { error } = await db().rpc("set_current_semester", { p_semester: p.data, p_actor: admin.userId });
  if (error) return refused(error);
  refresh();
  return { ok: "Current semester changed. Records and imports now start on it." };
}
