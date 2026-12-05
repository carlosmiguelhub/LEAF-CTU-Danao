import "server-only";
import { fetchAll } from "@/lib/db/fetch-all";
import { db } from "@/lib/db/server";
import { type PartTotals, type Result, resultFromTotals } from "@/modules/sast/aggregate";
import { reportName } from "@/modules/sast/scoring";

/** Results reads. Admin pages only. Means come from src/modules/sast; nothing is rounded here. */

export type InstructorRow = { instructorId: number; name: string; collegeCode: string; result: Result };

/** Every instructor with counted forms in the period, alphabetical by report name. */
export async function instructorResults(periodId: number): Promise<InstructorRow[]> {
  type Db = { instructor_id: number; part: 1 | 2 | 3; forms: number; score_sum: number; answers: number };
  const sums = await fetchAll<Db>(
    (from, to) =>
      db()
        .rpc("period_instructor_sums", { p_period: periodId })
        .order("instructor_id")
        .order("part")
        .range(from, to) as unknown as PromiseLike<{ data: Db[] | null; error: { message: string } | null }>,
    "instructor sums",
  );
  const totals = new Map<number, PartTotals[]>();
  for (const s of sums) {
    totals.set(s.instructor_id, [
      ...(totals.get(s.instructor_id) ?? []),
      { part: s.part, forms: s.forms, sum: s.score_sum, answers: s.answers },
    ]);
  }
  const ids = [...totals.keys()];
  const people = new Map<number, { name: string; collegeCode: string }>();
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db()
      .from("instructors")
      .select("id, last_name, first_name, middle_initial, colleges(code)")
      .in("id", ids.slice(i, i + 200));
    if (error) throw new Error(`instructors: ${error.message}`);
    for (const r of data ?? []) {
      const college = r.colleges as unknown as { code: string } | null;
      people.set(r.id, { name: reportName(r), collegeCode: college?.code ?? "" });
    }
  }
  return ids
    .map((id) => ({
      instructorId: id,
      ...(people.get(id) ?? { name: "(deleted)", collegeCode: "" }),
      result: resultFromTotals(totals.get(id)!),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}
