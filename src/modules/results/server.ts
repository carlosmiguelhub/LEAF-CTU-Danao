import "server-only";
import { fetchAll } from "@/lib/db/fetch-all";
import { db } from "@/lib/db/server";
import { type DetailDb, type InstructorDetail, detailFromDb } from "./detail";
import {
  type InstructorRow,
  type PersonDb,
  type ResultPerson,
  type SumDb,
  buildRows,
  personFromDb,
  totalsByInstructor,
} from "./table";

/**
 * Results reads. Admin pages and report routes only (the caller has passed requireAdmin()). Sums and counts come
 * from the database; src/modules/sast turns them into means. Never one student's answers.
 */

export type { InstructorRow } from "./table";

type DbResult<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Every instructor with a class in the period, as frozen at close (else as they are now). */
export async function resultPeople(periodId: number): Promise<ResultPerson[]> {
  const rows = await fetchAll<PersonDb>(
    (from, to) =>
      db()
        .rpc("period_result_instructors", { p_period: periodId })
        .order("instructor_id")
        .range(from, to) as unknown as DbResult<PersonDb>,
    "result instructors",
  );
  return rows.map(personFromDb);
}

/** Every instructor with counted forms in the period, alphabetical by report name. */
export async function instructorResults(periodId: number): Promise<InstructorRow[]> {
  const [people, sums] = await Promise.all([
    resultPeople(periodId),
    fetchAll<SumDb>(
      (from, to) =>
        db()
          .rpc("period_instructor_sums", { p_period: periodId })
          .order("instructor_id")
          .order("part")
          .range(from, to) as unknown as DbResult<SumDb>,
      "instructor sums",
    ),
  ]);
  return buildRows(people, totalsByInstructor(sums));
}

/** One instructor's page or PDF: null if they had no class in the period. */
export async function getInstructorDetail(periodId: number, instructorId: number): Promise<InstructorDetail | null> {
  const args = { p_period: periodId, p_instructor: instructorId };
  const [person, classes, classSums, itemSums, comments] = await Promise.all([
    db().rpc("period_result_instructors", { p_period: periodId }).eq("instructor_id", instructorId).maybeSingle(),
    db().rpc("period_instructor_classes", args),
    db().rpc("period_class_sums", args),
    db().rpc("period_item_sums", args),
    db().rpc("period_instructor_comments", args),
  ]);
  for (const [what, r] of Object.entries({ person, classes, classSums, itemSums, comments })) {
    if (r.error) throw new Error(`instructor ${what}: ${r.error.message}`);
  }
  if (!person.data) return null;
  return detailFromDb(personFromDb(person.data as PersonDb), {
    classes: (classes.data ?? []) as DetailDb["classes"],
    classSums: (classSums.data ?? []) as DetailDb["classSums"],
    itemSums: (itemSums.data ?? []) as DetailDb["itemSums"],
    comments: (comments.data ?? []) as DetailDb["comments"],
  });
}

/** Programs, for the Results program filter. */
export async function allPrograms(): Promise<{ id: number; code: string; collegeId: number }[]> {
  const { data, error } = await db().from("programs").select("id, code, college_id").order("code");
  if (error) throw new Error(`programs: ${error.message}`);
  return (data ?? []).map((p) => ({ id: p.id, code: p.code, collegeId: p.college_id }));
}
