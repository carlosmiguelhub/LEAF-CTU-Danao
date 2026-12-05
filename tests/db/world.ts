import { type Db, one } from "./harness";

/** Two COT classes for BSIT 3A Day, one student in the section, an open period. */
export async function world(db: Db) {
  const admin = await one<string>(db, `insert into auth.users (email) values ('sao@example.test') returning id`);
  await db.query(`insert into admins (user_id, display_name, email) values ($1, 'Test SAO', 'sao@example.test')`, [
    admin,
  ]);
  const semester = await one<number>(db, `select id from semesters where is_current`);
  const cot = await one<number>(db, `select id from colleges where code = 'COT'`);
  const bsit = await one<number>(db, `select id from programs where code = 'BSIT'`);
  const section = await one<number>(db, `select ensure_section($1, $2::smallint, 3::smallint, 'A', 'Day')`, [
    semester,
    bsit,
  ]);
  const teacher = (last: string) =>
    one<number>(db, `insert into instructors (college_id, last_name, first_name) values ($1, $2, 'Ana') returning id`, [
      cot,
      last,
    ]);
  const subject = (code: string) =>
    one<number>(db, `insert into subjects (college_id, course_code, title) values ($1, $2, 'Title') returning id`, [
      cot,
      code,
    ]);
  const klass = async (t: number, s: number) =>
    one<number>(
      db,
      `insert into classes (semester_id, instructor_id, subject_id, section_id) values ($1, $2, $3, $4) returning id`,
      [semester, t, s, section],
    );
  const a = await klass(await teacher("Bautista"), await subject("IT 314"));
  const b = await klass(await teacher("Abad"), await subject("IT 311"));
  const student = await one<number>(
    db,
    `insert into students (student_id, last_name, first_name, college_id) values ('1234567', 'Reyes', 'Jo', $1) returning id`,
    [cot],
  );
  await db.query(`insert into student_sections values ($1, $2)`, [student, section]);
  const period = await one<number>(db, `select create_period('2026-2027', '1st', $1::smallint[], null, null, $2)`, [
    [cot],
    admin,
  ]);
  await db.query(`select open_period($1, $2)`, [period, admin]);
  return { admin, student, a, b, period, section, cot, semester };
}
