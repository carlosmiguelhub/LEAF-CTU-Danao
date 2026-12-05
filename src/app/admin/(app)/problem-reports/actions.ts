"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/sao/ActionForm";
import { requireAdmin } from "@/lib/auth/admin";
import { db } from "@/lib/db/server";

const input = z.object({ id: z.coerce.number().int().positive(), solved: z.enum(["1", "0"]) });

/** Mark a problem report solved, or open it again. Logged by the database. */
export async function setSolved(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const p = input.safeParse({ id: form.get("id"), solved: form.get("solved") });
  if (!p.success) return { error: "That report couldn't be read. Reload the page." };
  const { error } = await db().rpc("set_problem_report_solved", {
    p_report: p.data.id,
    p_solved: p.data.solved === "1",
    p_actor: admin.userId,
  });
  if (error) {
    if (/not found/.test(error.message)) return { error: "This report no longer exists." };
    throw new Error(`problem report: ${error.message}`);
  }
  revalidatePath("/admin", "layout"); // the dashboard and the sidebar count change too
  return { ok: p.data.solved === "1" ? "Marked solved." : "Opened again." };
}
