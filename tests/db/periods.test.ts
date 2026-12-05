import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one, raises } from "./harness";

/** An admin and one COT class (BSIT 3A Day) in the seeded current semester, 2026-2027 1st. No period yet. */
async function setup(db: Db) {
  const admin = await one<string>(db, `insert into auth.users (email) values ('sao@example.test') returning id`);
  await db.query(`insert into admins (user_id, display_name, email) values ($1, 'Test SAO', 'sao@example.test')`, [
    admin,
  ]);
  const semester = await one<number>(db, `select id from semesters where is_current`);
  const cot = await one<number>(db, `select id from colleges where code = 'COT'`);
  const ceas = await one<number>(db, `select id from colleges where code = 'CEAS'`);
  const bsit = await one<number>(db, `select id from programs where code = 'BSIT'`);
  const instructor = await one<number>(
    db,
    `insert into instructors (college_id, last_name, first_name) values ($1, 'Dela Cruz', 'Juan') returning id`,
    [cot],
  );
  const subject = await one<number>(
    db,
    `insert into subjects (college_id, course_code, title) values ($1, 'IT 314', 'Web Systems') returning id`,
    [cot],
  );
  const section = await one<number>(db, `select ensure_section($1, $2::smallint, 3::smallint, 'A', 'Day')`, [
    semester,
    bsit,
  ]);
  await db.query(`insert into classes (semester_id, instructor_id, subject_id, section_id) values ($1, $2, $3, $4)`, [
    semester,
    instructor,
    subject,
    section,
  ]);
  return { admin, semester, cot, ceas };
}

const create = (
  db: Db,
  admin: string,
  colleges: number[],
  year = "2026-2027",
  term = "1st",
  closes: string | null = null,
) =>
  one<number>(db, `select create_period($1, $2::term, $3::smallint[], null, $4::timestamptz, $5)`, [
    year,
    term,
    colleges,
    closes,
    admin,
  ]);

describe("periods (Phase 5)", () => {
  let db: Db;
  let w: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    db = await freshDb();
    w = await setup(db);
  });

  it("creates a draft for a semester with its colleges, and audits", async () => {
    const id = await create(db, w.admin, [w.cot, w.ceas]);
    expect(await one(db, `select status from evaluation_periods where id = $1`, [id])).toBe("draft");
    expect(await one(db, `select semester_id from evaluation_periods where id = $1`, [id])).toBe(w.semester);
    expect(await one(db, `select count(*)::int from period_colleges where period_id = $1`, [id])).toBe(2);
    expect(await one(db, `select action from audit_log order by id desc limit 1`)).toBe("period.create");
  });

  it("creates the semester when it is new; refuses bad school years", async () => {
    const id = await create(db, w.admin, [w.cot], "2026-2027", "2nd");
    expect(
      await one(
        db,
        `select s.term from evaluation_periods p join semesters s on s.id = p.semester_id where p.id = $1`,
        [id],
      ),
    ).toBe("2nd");
    expect(await one(db, `select count(*)::int from semesters`)).toBe(2);
    expect(await raises(db, `select ensure_semester('2026-2028', '1st')`)).toMatch(/two years in a row/);
  });

  it("refuses a second period for the semester, no colleges, a past closing date, or a non-admin", async () => {
    await create(db, w.admin, [w.cot]);
    expect(
      await raises(db, `select create_period('2026-2027', '1st', '{${w.cot}}', null, null, $1)`, [w.admin]),
    ).toMatch(/already has an evaluation period/);
    expect(await raises(db, `select create_period('2027-2028', '1st', '{}', null, null, $1)`, [w.admin])).toMatch(
      /at least one college/,
    );
    expect(
      await raises(db, `select create_period('2027-2028', '1st', '{${w.cot}}', null, now() - interval '1 day', $1)`, [
        w.admin,
      ]),
    ).toMatch(/already passed/);
    const outsider = await one<string>(db, `insert into auth.users (email) values ('x@example.test') returning id`);
    expect(
      await raises(db, `select create_period('2027-2028', '1st', '{${w.cot}}', null, null, $1)`, [outsider]),
    ).toMatch(/only an SAO admin/);
  });

  it("a cancelled period frees the semester for a new one", async () => {
    const id = await create(db, w.admin, [w.cot]);
    await db.query(`select cancel_period($1, $2)`, [id, w.admin]);
    expect(await create(db, w.admin, [w.cot])).toBeGreaterThan(id);
  });

  it("counts the classes a draft would rate, then the frozen ones", async () => {
    const id = await create(db, w.admin, [w.ceas]);
    expect(await one(db, `select period_class_count($1)`, [id])).toBe(0);
    await db.query(`select update_period($1, $2::smallint[], null, null, $3)`, [id, [w.cot], w.admin]);
    expect(await one(db, `select period_class_count($1)`, [id])).toBe(1);
    expect(
      await one(db, `select array_agg(college_id)::int[] from period_colleges where period_id = $1`, [id]),
    ).toEqual([w.cot]);
    await db.query(`select open_period($1, $2)`, [id, w.admin]);
    expect(await one(db, `select period_class_count($1)`, [id])).toBe(1);
  });

  it("an open period can only move its closing date; a closed one can't change", async () => {
    const id = await create(db, w.admin, [w.cot]);
    await db.query(`select open_period($1, $2)`, [id, w.admin]);
    await db.query(`select update_period($1, $2::smallint[], null, now() + interval '7 days', $3)`, [
      id,
      [w.ceas],
      w.admin,
    ]);
    expect(
      await one(db, `select count(*)::int from period_colleges where period_id = $1 and college_id = $2`, [id, w.cot]),
    ).toBe(1);
    expect(await one(db, `select closes_at > now() from evaluation_periods where id = $1`, [id])).toBe(true);
    expect(await one(db, `select opens_at is not null from evaluation_periods where id = $1`, [id])).toBe(true);
    await db.query(`select close_period($1, 'test')`, [id]);
    expect(await raises(db, `select update_period($1, '{}', null, null, $2)`, [id, w.admin])).toMatch(
      /no longer be changed/,
    );
  });

  it("keeps one current semester", async () => {
    const s2 = await one<number>(db, `select ensure_semester('2026-2027', '2nd')`);
    await db.query(`select set_current_semester($1, $2)`, [s2, w.admin]);
    expect(await one(db, `select array_agg(id)::int[] from semesters where is_current`)).toEqual([s2]);
    expect(await one(db, `select action from audit_log order by id desc limit 1`)).toBe("semester.set_current");
  });
});
