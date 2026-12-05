import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one, raises } from "./harness";
import { world } from "./world";

describe("SAO pages (Phase 9)", () => {
  let db: Db;
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => {
    db = await freshDb();
    w = await world(db);
  });

  const addStudent = async (id: string, claimed: boolean) => {
    const s = await one<number>(
      db,
      `insert into students (student_id, last_name, first_name, college_id, password_hash, claimed_at)
       values ($1, 'Cruz', 'Lee', $2, $3, $4) returning id`,
      [id, w.cot, claimed ? "x" : null, claimed ? new Date().toISOString() : null],
    );
    await db.query(`insert into student_sections values ($1, $2)`, [s, w.section]);
    return s;
  };
  const rate = async (student: number, klass: number, score: number, submit = true) => {
    for (let i = 1; i <= 30; i++)
      await db.query(`select student_save_answer($1, $2, $3, $4)`, [student, klass, i, score]);
    if (submit) await db.query(`select student_submit($1, $2)`, [student, klass]);
  };

  it("progress counts forms per student and section, never answers", async () => {
    const idle = await addStudent("2000001", false);
    const busy = await addStudent("2000002", true);
    await rate(w.student, w.a, 5);
    await db.query(`select student_set_not_mine($1, $2, true)`, [w.student, w.b]);
    await db.query(`select student_save_answer($1, $2, 1, 4)`, [busy, w.a]);
    const rows = (
      await db.query<Record<string, unknown>>(
        `select student_id, section_id, due, submitted, started, not_mine, claimed from period_progress_rows($1)
         order by student_id`,
        [w.period],
      )
    ).rows;
    expect(rows).toEqual([
      { student_id: w.student, section_id: w.section, due: 1, submitted: 1, started: 0, not_mine: 1, claimed: false },
      { student_id: idle, section_id: w.section, due: 2, submitted: 0, started: 0, not_mine: 0, claimed: false },
      { student_id: busy, section_id: w.section, due: 2, submitted: 0, started: 1, not_mine: 0, claimed: true },
    ]);
    const columns = (await db.query(`select * from period_progress_rows($1) limit 1`, [w.period])).fields.map(
      (f) => f.name,
    );
    expect(columns.some((c) => /score|answer|comment/.test(c))).toBe(false);
  });

  it("progress per instructor counts forms and 'not my class'", async () => {
    await rate(w.student, w.a, 5);
    await db.query(`select student_set_not_mine($1, $2, true)`, [w.student, w.b]);
    const rows = (
      await db.query<Record<string, unknown>>(
        `select last_name, college_code, classes, due, submitted, not_mine from period_instructor_progress($1)
         order by last_name`,
        [w.period],
      )
    ).rows;
    expect(rows).toEqual([
      { last_name: "Abad", college_code: "COT", classes: 1, due: 0, submitted: 0, not_mine: 1 },
      { last_name: "Bautista", college_code: "COT", classes: 1, due: 1, submitted: 1, not_mine: 0 },
    ]);
  });

  it("instructor part sums count only submitted, unvoided forms", async () => {
    const other = await addStudent("2000003", true);
    await rate(w.student, w.a, 5);
    await rate(other, w.a, 3);
    const unsent = await addStudent("2000004", true);
    await rate(unsent, w.a, 1, false);
    const sums = (
      await db.query<Record<string, number>>(
        `select part, forms, score_sum, answers from period_instructor_sums($1) order by part`,
        [w.period],
      )
    ).rows;
    expect(sums).toEqual([
      { part: 1, forms: 2, score_sum: 80, answers: 20 },
      { part: 2, forms: 2, score_sum: 80, answers: 20 },
      { part: 3, forms: 2, score_sum: 80, answers: 20 },
    ]);
  });

  it("problem reports: 5 an hour per device or student, then solved and reopened", async () => {
    const send = (student: number | null, ip: string) =>
      db.query(`select submit_problem_report($1, null, '/forms', 'Missing IT 314', 'missing_class', $2)`, [
        student,
        ip,
      ]);
    for (let i = 0; i < 5; i++) await send(null, "ip-a");
    expect(await raises(db, `select submit_problem_report(null, null, '/', 'x', null, 'ip-a')`)).toMatch(
      /too many problem reports/,
    );
    await send(w.student, "ip-b");
    for (let i = 0; i < 4; i++) await send(w.student, `ip-${i + 10}`);
    expect(await raises(db, `select submit_problem_report($1, null, '/', 'x', null, 'ip-new')`, [w.student])).toMatch(
      /too many/,
    );
    expect(await raises(db, `select submit_problem_report(null, null, '/', 'x', 'nonsense', 'ip-z')`)).toMatch(
      /check constraint/,
    );

    const id = await one<number>(db, `select min(id) from problem_reports`);
    await db.query(`select set_problem_report_solved($1, true, $2)`, [id, w.admin]);
    expect(await one(db, `select solved_by from problem_reports where id = $1`, [id])).toBe(w.admin);
    await db.query(`select set_problem_report_solved($1, false, $2)`, [id, w.admin]);
    expect(await one(db, `select solved_at from problem_reports where id = $1`, [id])).toBeNull();
    expect(await one(db, `select count(*)::int from audit_log where action like 'problem.%'`)).toBe(2);
  });

  it("keeps at least 2 SAO accounts and never removes your own", async () => {
    const add = async (email: string) => {
      const id = await one<string>(db, `insert into auth.users (email) values ($1) returning id`, [email]);
      await db.query(`insert into admins (user_id, display_name, email) values ($1, 'X', $2)`, [id, email]);
      return id;
    };
    const second = await add("two@example.test");
    expect(await raises(db, `select remove_admin($1, $2)`, [second, w.admin])).toMatch(/at least 2/);
    expect(await raises(db, `select remove_admin($1, $1)`, [w.admin])).toMatch(/your own/);
    await add("three@example.test");
    await db.query(`select remove_admin($1, $2)`, [second, w.admin]);
    expect(await one(db, `select count(*)::int from admins`)).toBe(2);
    expect(await one(db, `select target from audit_log where action = 'admin.remove'`)).toBe("two@example.test");
  });

  it("changes the student sign-in method, logged, and refuses unknown ones", async () => {
    await db.query(`select set_setting('student_sign_in_method', '"last_name"', $1)`, [w.admin]);
    expect(await one(db, `select value from settings where key = 'student_sign_in_method'`)).toBe("last_name");
    expect(await raises(db, `select set_setting('student_sign_in_method', '"email"', $1)`, [w.admin])).toMatch(
      /unknown sign-in method/,
    );
  });
});
