import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one, raises } from "./harness";

type Ids = { admin: string; semester: number; cot: number; ceas: number; bsit: number };

async function setup(db: Db): Promise<Ids> {
  const admin = await one<string>(db, `insert into auth.users (email) values ('sao@example.test') returning id`);
  await db.query(`insert into admins (user_id, display_name, email) values ($1, 'Test SAO', 'sao@example.test')`, [
    admin,
  ]);
  return {
    admin,
    semester: await one<number>(db, `select id from semesters where is_current`),
    cot: await one<number>(db, `select id from colleges where code = 'COT'`),
    ceas: await one<number>(db, `select id from colleges where code = 'CEAS'`),
    bsit: await one<number>(db, `select id from programs where code = 'BSIT'`),
  };
}

const call = async <T = Record<string, unknown>>(db: Db, fn: string, ids: Ids, rows: unknown[], extra = "") =>
  one<T>(db, `select ${fn}($1, 'file.csv', $2, $3::jsonb${extra})`, [ids.semester, ids.admin, JSON.stringify(rows)]);

const sec = (ids: Ids, block = "A", shift = "Day") => ({ program_id: ids.bsit, year_level: 3, block, shift });

describe("imports", () => {
  let db: Db;
  let ids: Ids;
  beforeEach(async () => {
    db = await freshDb();
    ids = await setup(db);
  });

  it("instructors: creates, updates an exact match, merges a 'same one', records the batch and audits", async () => {
    const first = await call(db, "import_instructors", ids, [
      { college_id: ids.cot, last_name: "Dela Cruz", first_name: "Juan", middle_initial: "A", academic_rank: null },
      {
        college_id: ids.cot,
        last_name: "Reyes",
        first_name: "Ana",
        middle_initial: null,
        academic_rank: "INSTRUCTOR I",
      },
    ]);
    expect(first).toMatchObject({ created: 2, updated: 0, skipped: 0 });

    const juan = await one<number>(db, `select id from instructors where last_name = 'Dela Cruz'`);
    const second = await call(
      db,
      "import_instructors",
      ids,
      [
        // Same row again (exact match on the unique key): updated, rank filled in, initial kept.
        {
          college_id: ids.cot,
          last_name: "Dela Cruz",
          first_name: "Juan",
          middle_initial: null,
          academic_rank: "ASST PROF I",
        },
        // The SAO said "Delacruz, Juan" in CEAS is the same person: moves college, keeps the stored name.
        {
          id: juan,
          college_id: ids.ceas,
          last_name: "Delacruz",
          first_name: "Juan",
          middle_initial: null,
          academic_rank: null,
        },
      ],
      ", 3",
    );
    expect(second).toMatchObject({ created: 0, updated: 2, skipped: 3 });
    expect(
      (
        await db.query(`select last_name, middle_initial, academic_rank, college_id from instructors where id = $1`, [
          juan,
        ])
      ).rows,
    ).toEqual([{ last_name: "Dela Cruz", middle_initial: "A", academic_rank: "ASST PROF I", college_id: ids.ceas }]);

    expect(
      await one(db, `select count(*)::int from import_batches where kind = 'instructors' and status = 'published'`),
    ).toBe(2);
    expect(await one(db, `select count(*)::int from audit_log where action = 'import.instructors'`)).toBe(2);
  });

  it("subjects: a 'same one' takes the new code; refuses an unknown target", async () => {
    await call(db, "import_subjects", ids, [
      { college_id: ids.cot, course_code: "IT 314", title: "Web Systems", units: 3 },
    ]);
    const it314 = await one<number>(db, `select id from subjects where course_code = 'IT 314'`);
    await call(db, "import_subjects", ids, [
      { id: it314, college_id: ids.cot, course_code: "IT 414", title: "Web Systems", units: null },
    ]);
    expect((await db.query(`select course_code, units from subjects where id = $1`, [it314])).rows).toEqual([
      { course_code: "IT 414", units: "3.0" },
    ]);
    expect(
      await raises(db, `select import_subjects($1, 'f', $2, $3::jsonb)`, [
        ids.semester,
        ids.admin,
        JSON.stringify([{ id: 999, college_id: ids.cot, course_code: "X", title: "Y" }]),
      ]),
    ).toMatch(/subject 999 not found/);
  });

  async function loadClasses() {
    await call(db, "import_instructors", ids, [
      { college_id: ids.cot, last_name: "Dela Cruz", first_name: "Juan" },
      { college_id: ids.cot, last_name: "Reyes", first_name: "Ana" },
    ]);
    await call(db, "import_subjects", ids, [
      { college_id: ids.cot, course_code: "IT 314", title: "Web Systems" },
      { college_id: ids.cot, course_code: "IT 315", title: "Security" },
    ]);
    const i = (last: string) => one<number>(db, `select id from instructors where last_name = $1`, [last]);
    const s = (code: string) => one<number>(db, `select id from subjects where course_code = $1`, [code]);
    return { juan: await i("Dela Cruz"), ana: await i("Reyes"), it314: await s("IT 314"), it315: await s("IT 315") };
  }

  it("classes: creates sections as needed and is safe to run twice", async () => {
    const t = await loadClasses();
    const rows = [
      { ...sec(ids), subject_id: t.it314, instructor_id: t.juan },
      { ...sec(ids), subject_id: t.it315, instructor_id: t.ana },
      { ...sec(ids, "A", "Night"), subject_id: t.it314, instructor_id: t.juan },
    ];
    expect(await call(db, "import_classes", ids, rows)).toMatchObject({ created: 3, existing: 0, new_sections: 2 });
    expect(await call(db, "import_classes", ids, rows)).toMatchObject({ created: 0, existing: 3, new_sections: 0 });
    expect(await one(db, `select string_agg(code, ', ' order by code) from sections`)).toBe(
      "BSIT 3A Day, BSIT 3A Night",
    );
  });

  it("students: block students get every class of their section, including classes loaded later", async () => {
    const t = await loadClasses();
    await call(db, "import_classes", ids, [{ ...sec(ids), subject_id: t.it314, instructor_id: t.juan }]);
    const report = await call(db, "import_students", ids, [
      {
        student_id: "2301234",
        last_name: "Santos",
        first_name: "Maria",
        birthdate_hash: "h1",
        college_id: ids.cot,
        section: sec(ids),
      },
      {
        student_id: "2301236",
        last_name: "Tan",
        first_name: "Liza",
        birthdate_hash: null,
        college_id: ids.cot,
        section: null,
      },
    ]);
    expect(report).toMatchObject({ created: 2, updated: 0, irregular: 1 });
    const classesOf = (sid: string) =>
      one<number>(
        db,
        `select count(*)::int from enrolments e join students s on s.id = e.student_id where s.student_id = $1`,
        [sid],
      );
    expect(await classesOf("2301234")).toBe(1);
    expect(await classesOf("2301236")).toBe(0);

    // A class added to the section afterwards reaches its students too.
    await call(db, "import_classes", ids, [{ ...sec(ids), subject_id: t.it315, instructor_id: t.ana }]);
    expect(await classesOf("2301234")).toBe(2);
  });

  it("students: a re-import updates names, keeps a stored birthdate, and moves a changed section", async () => {
    const t = await loadClasses();
    await call(db, "import_classes", ids, [
      { ...sec(ids, "A"), subject_id: t.it314, instructor_id: t.juan },
      { ...sec(ids, "B"), subject_id: t.it315, instructor_id: t.ana },
    ]);
    const row = { student_id: "2301234", last_name: "Santos", first_name: "Maria", college_id: ids.cot };
    await call(db, "import_students", ids, [{ ...row, birthdate_hash: "h1", section: sec(ids, "A") }]);
    const report = await call(db, "import_students", ids, [
      { ...row, first_name: "Maria Luisa", birthdate_hash: null, section: sec(ids, "B") },
    ]);
    expect(report).toMatchObject({ created: 0, updated: 1, moved: 1 });
    expect((await db.query(`select first_name, birthdate_hash from students`)).rows).toEqual([
      { first_name: "Maria Luisa", birthdate_hash: "h1" },
    ]);
    expect(
      await one(
        db,
        `select string_agg(su.course_code, ',') from enrolments e join classes c on c.id = e.class_id
                     join subjects su on su.id = c.subject_id`,
      ),
    ).toBe("IT 315");
  });

  it("students: leaving a section keeps a class the student already started rating", async () => {
    const t = await loadClasses();
    await call(db, "import_classes", ids, [{ ...sec(ids, "A"), subject_id: t.it314, instructor_id: t.juan }]);
    await call(db, "import_students", ids, [
      { student_id: "2301234", last_name: "Santos", first_name: "Maria", college_id: ids.cot, section: sec(ids, "A") },
    ]);
    const klass = await one<number>(db, `select id from classes`);
    const period = await one<number>(db, `insert into evaluation_periods (semester_id) values ($1) returning id`, [
      ids.semester,
    ]);
    await db.query(`insert into period_colleges values ($1, $2)`, [period, ids.cot]);
    await db.query(`select open_period($1, $2)`, [period, ids.admin]);
    const student = await one<number>(db, `select id from students`);
    await db.query(`select student_save_answer($1, $2, 1, 5)`, [student, klass]);

    await call(db, "import_students", ids, [
      { student_id: "2301234", last_name: "Santos", first_name: "Maria", college_id: ids.cot, section: null },
    ]);
    expect(await one(db, `select count(*)::int from student_sections`)).toBe(0);
    expect(await one(db, `select count(*)::int from enrolments`)).toBe(1);
  });

  it("irregular class lists: checks first without writing, then adds the matches", async () => {
    const t = await loadClasses();
    await call(db, "import_classes", ids, [
      { ...sec(ids, "A"), subject_id: t.it314, instructor_id: t.juan },
      { ...sec(ids, "A"), subject_id: t.it315, instructor_id: t.juan },
      { ...sec(ids, "A"), subject_id: t.it315, instructor_id: t.ana },
    ]);
    await call(db, "import_students", ids, [
      { student_id: "2301236", last_name: "Tan", first_name: "Liza", college_id: ids.cot, section: null },
    ]);
    const rows = [
      { row: 2, student_id: "2301236", ...sec(ids, "A"), course_code: "it314", instructor_last_name: null },
      { row: 3, student_id: "2301236", ...sec(ids, "A"), course_code: "IT 315", instructor_last_name: null },
      { row: 4, student_id: "2301236", ...sec(ids, "A"), course_code: "IT 315", instructor_last_name: "reyes" },
      { row: 5, student_id: "9999999", ...sec(ids, "A"), course_code: "IT 314", instructor_last_name: null },
      { row: 6, student_id: "2301236", ...sec(ids, "C"), course_code: "IT 314", instructor_last_name: null },
      { row: 7, student_id: "2301236", ...sec(ids, "A"), course_code: "IT 999", instructor_last_name: null },
    ];
    const check = await call<{ errors: { row: number; message: string }[] }>(
      db,
      "import_enrolments",
      ids,
      rows,
      ", 0, false",
    );
    expect(check.errors).toEqual([
      { row: 3, message: "2 instructors teach IT 315 in BSIT 3A Day: add the instructor last name." },
      { row: 5, message: "No student with ID 9999999. Import the student list first." },
      { row: 6, message: "That section has no classes this semester. Import the classes first." },
      { row: 7, message: "No IT 999 class in BSIT 3A Day this semester." },
    ]);
    expect(await one(db, `select count(*)::int from enrolments`)).toBe(0);
    expect(await one(db, `select count(*)::int from import_batches`)).toBe(4); // the four setup imports; the check added none

    const done = await call(db, "import_enrolments", ids, rows, ", 1, true");
    expect(done).toMatchObject({ created: 2, existing: 0, skipped: 5 });
    expect(await one(db, `select string_agg(distinct source, ',') from enrolments`)).toBe("list");
  });

  it("refuses an import by someone who isn't an SAO admin", async () => {
    const stranger = await one<string>(db, `insert into auth.users (email) values ('x@example.test') returning id`);
    expect(await raises(db, `select import_instructors($1, 'f', $2, '[]'::jsonb)`, [ids.semester, stranger])).toMatch(
      /only an SAO admin/,
    );
  });

  it("lets only the server call the import functions", async () => {
    const can = (role: string) =>
      one<boolean>(db, `select has_function_privilege($1, 'import_students(int, text, uuid, jsonb, int)', 'execute')`, [
        role,
      ]);
    expect(await can("service_role")).toBe(true);
    expect(await can("anon")).toBe(false);
    expect(await can("authenticated")).toBe(false);
  });
});
