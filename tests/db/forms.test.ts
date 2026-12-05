import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one, raises } from "./harness";
import { world } from "./world";

describe("student forms (Phase 7)", () => {
  let db: Db;
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => {
    db = await freshDb();
    w = await world(db);
  });

  const forms = async () =>
    (
      await db.query<{ class_id: number; status: string; answered: number; instructor_last: string }>(
        `select class_id, status, answered, instructor_last from student_my_forms($1)`,
        [w.student],
      )
    ).rows;
  const state = (klass: number) =>
    one<{
      status: string;
      answers: Record<string, number>;
      comment: string | null;
      class: Record<string, string>;
    } | null>(db, `select student_form_state($1, $2)`, [w.student, klass]);

  it("lists the open period's classes by instructor with each form's status", async () => {
    expect(await forms()).toEqual([
      { class_id: w.b, status: "not_started", answered: 0, instructor_last: "Abad" },
      { class_id: w.a, status: "not_started", answered: 0, instructor_last: "Bautista" },
    ]);
    await db.query(`select student_save_answer($1, $2, 1, 5)`, [w.student, w.a]);
    await db.query(`select student_save_answer($1, $2, 2, 4)`, [w.student, w.a]);
    expect((await forms()).find((f) => f.class_id === w.a)).toMatchObject({ status: "in_progress", answered: 2 });

    for (let i = 1; i <= 30; i++) await db.query(`select student_save_answer($1, $2, $3, 4)`, [w.student, w.b, i]);
    await db.query(`select student_submit($1, $2)`, [w.student, w.b]);
    expect((await forms()).find((f) => f.class_id === w.b)).toMatchObject({ status: "done", answered: 30 });
  });

  it("shows 'not my class' and hides nothing else; nothing once the period closes", async () => {
    await db.query(`select student_set_not_mine($1, $2, true)`, [w.student, w.a]);
    expect((await forms()).find((f) => f.class_id === w.a)?.status).toBe("not_mine");
    expect(await state(w.a)).toBeNull();
    await db.query(`select student_set_not_mine($1, $2, false)`, [w.student, w.a]);
    expect((await state(w.a))?.status).toBe("not_started");

    await db.query(`select close_period($1, 'test')`, [w.period]);
    expect(await forms()).toEqual([]);
    expect(await state(w.a)).toBeNull();
  });

  it("returns the student's own draft answers and comment, then nothing once submitted", async () => {
    await db.query(`select student_save_answer($1, $2, 3, 2)`, [w.student, w.a]);
    await db.query(`select student_save_comment($1, $2, 'Clear lessons')`, [w.student, w.a]);
    expect(await state(w.a)).toMatchObject({
      status: "in_progress",
      answers: { "3": 2 },
      comment: "Clear lessons",
      class: { course_code: "IT 314", section: "BSIT 3A Day", last_name: "Bautista" },
    });
    for (let i = 1; i <= 30; i++) await db.query(`select student_save_answer($1, $2, $3, 5)`, [w.student, w.a, i]);
    await db.query(`select student_submit($1, $2)`, [w.student, w.a]);
    const done = await state(w.a);
    expect(done).toMatchObject({ status: "done", answers: {}, comment: null });
    expect(JSON.stringify(done)).not.toMatch(/score|total/);
    expect(await raises(db, `select student_save_answer($1, $2, 1, 1)`, [w.student, w.a])).toMatch(/already submitted/);
  });

  it("gives nothing for a class the student isn't enrolled in", async () => {
    const other = await one<number>(
      db,
      `insert into students (student_id, last_name, first_name, college_id) select '7654321', 'X', 'Y', college_id from students limit 1 returning id`,
    );
    expect(await one(db, `select student_form_state($1, $2)`, [other, w.a])).toBeNull();
    expect((await db.query(`select * from student_my_forms($1)`, [other])).rows).toEqual([]);
  });
});
