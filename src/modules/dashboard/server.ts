import "server-only";
import { db } from "@/lib/db/server";
import { type Term, semesterLabel } from "@/modules/periods/label";

/** Where the current semester stands, for the dashboard's next step. Admin pages only. */
export async function currentSemesterState(): Promise<{
  label: string | null;
  period: "draft" | "open" | "closed" | null;
  classes: number;
}> {
  const { data: sem, error } = await db()
    .from("semesters")
    .select("id, academic_year, term")
    .eq("is_current", true)
    .maybeSingle();
  if (error) throw new Error(`current semester: ${error.message}`);
  if (!sem) return { label: null, period: null, classes: 0 };
  const [periods, classes] = await Promise.all([
    db().from("evaluation_periods").select("status").eq("semester_id", sem.id).neq("status", "cancelled"),
    db().from("classes").select("id", { count: "exact", head: true }).eq("semester_id", sem.id),
  ]);
  if (periods.error) throw new Error(`periods: ${periods.error.message}`);
  if (classes.error) throw new Error(`classes: ${classes.error.message}`);
  const status = (periods.data?.[0]?.status ?? null) as "draft" | "open" | "closed" | null;
  return { label: semesterLabel(sem.term as Term, sem.academic_year), period: status, classes: classes.count ?? 0 };
}
