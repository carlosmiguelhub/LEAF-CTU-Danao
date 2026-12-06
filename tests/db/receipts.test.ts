import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one } from "./harness";
import { world } from "./world";

type Raw = {
  period_id: number;
  period_status: string;
  term: string;
  academic_year: string;
  classes: { class_id: number; status: string; response_id: string | null; submitted_at: string | null }[];
} | null;

describe("student_receipt (completion receipt)", () => {
  let db: Db;
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => {
    db = await freshDb();
    w = await world(db);
  });

  const receipt = (student = w.student) => one<Raw>(db, `select student_receipt($1)`, [student]);
  const submit = async (klass: number) => {
    for (let i = 1; i <= 30; i++) await db.query(`select student_save_answer($1, $2, $3, 4)`, [w.student, klass, i]);
    await db.query(`select student_submit($1, $2)`, [w.student, klass]);
  };
  const statuses = async () => Object.fromEntries((await receipt())!.classes.map((c) => [c.class_id, c.status]));

  it("lists the open period's classes, with a response id only for submitted forms", async () => {
    expect(await receipt()).toMatchObject({ period_id: w.period, period_status: "open", term: "1st" });
    expect(await statuses()).toEqual({ [w.a]: "not_started", [w.b]: "not_started" });

    await db.query(`select student_save_answer($1, $2, 1, 5)`, [w.student, w.a]);
    await submit(w.b);
    const r = (await receipt())!;
    const a = r.classes.find((c) => c.class_id === w.a)!;
    const b = r.classes.find((c) => c.class_id === w.b)!;
    expect(a).toMatchObject({ status: "in_progress", response_id: null, submitted_at: null });
    expect(b.status).toBe("done");
    expect(b.response_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(b.submitted_at).not.toBeNull();
  });

  it("never returns a score or an answer", async () => {
    await submit(w.a);
    expect(JSON.stringify(await receipt())).not.toMatch(/score|total|answer|comment/i);
  });

  it("shows 'not my class'", async () => {
    await db.query(`select student_set_not_mine($1, $2, true)`, [w.student, w.a]);
    expect((await statuses())[w.a]).toBe("not_mine");
  });

  it("still answers once the period closes, when students need it for clearance", async () => {
    await submit(w.a);
    await submit(w.b);
    await db.query(`select close_period($1, 'test')`, [w.period]);
    expect(await receipt()).toMatchObject({ period_id: w.period, period_status: "closed" });
    expect(await statuses()).toEqual({ [w.a]: "done", [w.b]: "done" });
  });

  it("counts a voided form as not submitted", async () => {
    await submit(w.a);
    await db.query(`update responses set voided_by = $1, void_reason = 'wrong class' where status = 'submitted'`, [
      w.admin,
    ]);
    expect((await statuses())[w.a]).toBe("not_started");
  });

  it("is null without a started period with the student's classes", async () => {
    const other = await one<number>(
      db,
      `insert into students (student_id, last_name, first_name, college_id) values ('7654321', 'X', 'Y', $1) returning id`,
      [w.cot],
    );
    expect(await receipt(other)).toBeNull();

    await db.query(`update evaluation_periods set opens_at = now() + interval '1 day' where id = $1`, [w.period]);
    expect(await receipt()).toBeNull();
  });
});
