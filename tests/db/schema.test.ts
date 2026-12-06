import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one, raises } from "./harness";

/** One COT class (instructor + subject + BSIT 3A Day) with one enrolled student, in the seeded current semester. */
async function world(db: Db) {
  const admin = await one<string>(db, `insert into auth.users (email) values ('sao@example.test') returning id`);
  await db.query(`insert into admins (user_id, display_name, email) values ($1, 'Test SAO', 'sao@example.test')`, [
    admin,
  ]);
  const semester = await one<number>(db, `select id from semesters where is_current`);
  const cot = await one<number>(db, `select id from colleges where code = 'COT'`);
  const bsit = await one<number>(db, `select id from programs where code = 'BSIT'`);
  const instructor = await one<number>(
    db,
    `insert into instructors (college_id, last_name, first_name, middle_initial, academic_rank)
     values ($1, 'Dela Cruz', 'Juan', 'A', 'INSTRUCTOR I') returning id`,
    [cot],
  );
  const subject = await one<number>(
    db,
    `insert into subjects (college_id, course_code, title) values ($1, 'IT 314', 'Web Systems') returning id`,
    [cot],
  );
  const section = await one<number>(
    db,
    `insert into sections (semester_id, college_id, program_id, year_level, block) values ($1, $2, $3, 3, 'A') returning id`,
    [semester, cot, bsit],
  );
  const klass = await one<number>(
    db,
    `insert into classes (semester_id, instructor_id, subject_id, section_id) values ($1, $2, $3, $4) returning id`,
    [semester, instructor, subject, section],
  );
  const student = await one<number>(
    db,
    `insert into students (student_id, last_name, first_name, college_id, birthdate_hash)
     values ('1234567', 'Reyes', 'Ana', $1, 'hash') returning id`,
    [cot],
  );
  // Joining the section enrols the student in its classes (20261205000006_imports.sql).
  await db.query(`insert into student_sections values ($1, $2)`, [student, section]);
  const period = await one<number>(db, `insert into evaluation_periods (semester_id) values ($1) returning id`, [
    semester,
  ]);
  await db.query(`insert into period_colleges values ($1, $2)`, [period, cot]);
  return { admin, semester, cot, bsit, instructor, subject, section, klass, student, period };
}

const answerAll = async (db: Db, student: number, klass: number, upTo = 30, score = 5) => {
  for (let i = 1; i <= upTo; i++)
    await db.query(`select student_save_answer($1, $2, $3, $4)`, [student, klass, i, score]);
};

describe("schema", () => {
  let db: Db;
  beforeEach(async () => {
    db = await freshDb();
  });

  it("applies every migration and the seed cleanly", async () => {
    expect(await one(db, `select count(*)::int from questionnaire_items`)).toBe(30);
    expect(await one(db, `select count(*)::int from questionnaire_items where part = 2`)).toBe(10);
    expect(await one(db, `select part_title from questionnaire_items where item_no = 21`)).toBe("Personality");
    expect(await one(db, `select count(*)::int from colleges`)).toBe(4);
    expect(await one(db, `select value #>> '{}' from settings where key = 'student_sign_in_method'`)).toBe("birthdate");
  });

  it("has RLS on every table and no policies at all", async () => {
    const off = await db.query(
      `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(off.rows).toEqual([]);
    expect(await one(db, `select count(*)::int from pg_policies where schemaname = 'public'`)).toBe(0);
  });

  it("gives the browser roles nothing", async () => {
    await world(db);
    await db.exec(`set role anon`);
    expect(await raises(db, `select * from students`)).toMatch(/permission denied/);
    expect(await raises(db, `select student_submit(1, 1)`)).toMatch(/permission denied/);
    await db.exec(`reset role; set role authenticated`);
    expect(await raises(db, `select * from responses`)).toMatch(/permission denied/);
    await db.exec(`reset role`);
  });

  it("gives the browser roles no privilege on any table, view, sequence or function, including new ones", async () => {
    for (const role of ["anon", "authenticated"]) {
      const leaks = (
        await db.query<{ what: string }>(
          `select 'table ' || c.relname as what from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public'
              and case when c.relkind in ('r', 'v', 'm', 'p')
                  then has_table_privilege($1, c.oid, 'select, insert, update, delete, truncate, references, trigger')
                  else false end
           union all
           select 'sequence ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public'
              and case when c.relkind = 'S' then has_sequence_privilege($1, c.oid, 'usage, select, update') else false end
           union all
           select 'function ' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and has_function_privilege($1, p.oid, 'execute')`,
          [role],
        )
      ).rows.map((r) => r.what);
      expect(leaks, role).toEqual([]);
    }
    // And the server role can call what the app uses.
    expect(
      await one(db, `select has_function_privilege('service_role', 'period_instructor_comments(int, int)', 'execute')`),
    ).toBe(true);
  });

  it("gives the server role row access to every table and sequence, and nothing more", async () => {
    const missing = (
      await db.query<{ what: string }>(
        `select 'table ' || c.relname as what from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public'
            and case when c.relkind in ('r', 'p')
                then not has_table_privilege('service_role', c.oid, 'select, insert, update, delete') else false end
         union all
         select 'view ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public'
            and case when c.relkind in ('v', 'm') then not has_table_privilege('service_role', c.oid, 'select') else false end
         union all
         select 'sequence ' || c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public'
            and case when c.relkind = 'S' then not has_sequence_privilege('service_role', c.oid, 'usage') else false end`,
      )
    ).rows.map((r) => r.what);
    expect(missing).toEqual([]);
    expect(
      await one(
        db,
        `select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public'
            and case when c.relkind in ('r', 'p') then has_table_privilege('service_role', c.oid, 'truncate') else false end`,
      ),
    ).toBe(0);
    // As the server itself: a function that reads tables works.
    await db.exec(`set role service_role`);
    try {
      await db.query(`select throttle_locked(array['probe'])`);
      await db.query(`select count(*) from students`);
    } finally {
      await db.exec(`reset role`);
    }
  });

  it("generates section codes and requires 7-digit student IDs", async () => {
    const w = await world(db);
    expect(await one(db, `select code from sections where id = $1`, [w.section])).toBe("BSIT 3A Day");
    expect(
      await raises(
        db,
        `insert into students (student_id, last_name, first_name, college_id) values ('12345', 'X', 'Y', $1)`,
        [w.cot],
      ),
    ).toMatch(/student_id_check/);
  });

  describe("periods", () => {
    it("opens: freezes the classes and audits", async () => {
      const w = await world(db);
      expect(await one(db, `select open_period($1, $2)`, [w.period, w.admin])).toBe(1);
      expect(await one(db, `select status from evaluation_periods where id = $1`, [w.period])).toBe("open");
      expect(await one(db, `select count(*)::int from period_classes where period_id = $1`, [w.period])).toBe(1);
      expect(await one(db, `select action from audit_log order by id desc limit 1`)).toBe("period.open");
    });

    it("refuses to open with no classes in the chosen colleges", async () => {
      const w = await world(db);
      await db.query(`delete from period_colleges where period_id = $1`, [w.period]);
      await db.query(`insert into period_colleges select $1, id from colleges where code = 'COE'`, [w.period]);
      expect(await raises(db, `select open_period($1, $2)`, [w.period, w.admin])).toMatch(/no classes/);
    });

    it("allows one period per semester and one open at a time", async () => {
      const w = await world(db);
      expect(await raises(db, `insert into evaluation_periods (semester_id) values ($1)`, [w.semester])).toMatch(
        /one_per_semester/,
      );
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      const s2 = await one<number>(
        db,
        `insert into semesters (academic_year, term) values ('2026-2027', '2nd') returning id`,
      );
      const p2 = await one<number>(db, `insert into evaluation_periods (semester_id) values ($1) returning id`, [s2]);
      expect(await raises(db, `update evaluation_periods set status = 'open' where id = $1`, [p2])).toMatch(/one_open/);
    });

    it("locks colleges once open and never moves status backwards", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      expect(await raises(db, `delete from period_colleges where period_id = $1`, [w.period])).toMatch(/draft/);
      await db.query(`select close_period($1, 'test')`, [w.period]);
      expect(await raises(db, `update evaluation_periods set status = 'open' where id = $1`, [w.period])).toMatch(
        /cannot go from closed to open/,
      );
    });

    it("snapshots each class at close; the snapshot is then frozen", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await db.query(`select close_period($1, 'test')`, [w.period]);
      const snap = await one<Record<string, string>>(db, `select snapshot from period_classes where class_id = $1`, [
        w.klass,
      ]);
      expect(snap).toMatchObject({
        last_name: "Dela Cruz",
        course_code: "IT 314",
        section: "BSIT 3A Day",
        college_code: "COT",
      });
      // A later fix in Records doesn't change the report.
      await db.query(`update instructors set last_name = 'Delacruz' where id = $1`, [w.instructor]);
      expect(await one(db, `select snapshot->>'last_name' from period_classes where class_id = $1`, [w.klass])).toBe(
        "Dela Cruz",
      );
      expect(await raises(db, `update period_classes set snapshot = '{}' where class_id = $1`, [w.klass])).toMatch(
        /cannot be changed/,
      );
    });

    it("counts students with forms left", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      expect(await one(db, `select period_students_left($1)`, [w.period])).toBe(1);
      await answerAll(db, w.student, w.klass);
      await db.query(`select student_submit($1, $2)`, [w.student, w.klass]);
      expect(await one(db, `select period_students_left($1)`, [w.period])).toBe(0);
    });

    it("cancels while nothing is submitted, freeing the classes; not after a submit", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await answerAll(db, w.student, w.klass, 5);
      await db.query(`select cancel_period($1, $2)`, [w.period, w.admin]);
      expect(await one(db, `select count(*)::int from period_classes`)).toBe(0);
      expect(await one(db, `select count(*)::int from responses`)).toBe(0);

      const p2 = await one<number>(db, `insert into evaluation_periods (semester_id) values ($1) returning id`, [
        w.semester,
      ]);
      await db.query(`insert into period_colleges values ($1, $2)`, [p2, w.cot]);
      await db.query(`select open_period($1, $2)`, [p2, w.admin]);
      await answerAll(db, w.student, w.klass);
      await db.query(`select student_submit($1, $2)`, [w.student, w.klass]);
      expect(await raises(db, `select cancel_period($1, $2)`, [p2, w.admin])).toMatch(/already submitted/);
    });

    it("closes due periods from the scheduled job", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await db.query(
        `update evaluation_periods set opens_at = now() - interval '1 day', closes_at = now() - interval '1 minute' where id = $1`,
        [w.period],
      );
      expect(await one(db, `select close_due_periods()`)).toBe(1);
      expect(await one(db, `select status from evaluation_periods where id = $1`, [w.period])).toBe("closed");
    });
  });

  describe("forms", () => {
    it("saves only while enrolled and open", async () => {
      const w = await world(db);
      // Draft period: not open yet.
      expect(await raises(db, `select student_save_answer($1, $2, 1, 5)`, [w.student, w.klass])).toMatch(/not open/);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await db.query(`select student_save_answer($1, $2, 1, 5)`, [w.student, w.klass]);
      // Another student who isn't enrolled.
      const other = await one<number>(
        db,
        `insert into students (student_id, last_name, first_name, college_id) values ('7654321', 'Cruz', 'Ben', $1) returning id`,
        [w.cot],
      );
      expect(await raises(db, `select student_save_answer($1, $2, 1, 5)`, [other, w.klass])).toMatch(/not open/);
    });

    it("rejects scores outside 1-5 and items outside 1-30", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      expect(await raises(db, `select student_save_answer($1, $2, 1, 6)`, [w.student, w.klass])).toMatch(/score_check/);
      expect(await raises(db, `select student_save_answer($1, $2, 31, 5)`, [w.student, w.klass])).toMatch(
        /foreign key/,
      );
    });

    it("submits only with all 30 answered; computes the score; then locks everything", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await answerAll(db, w.student, w.klass, 29, 4);
      expect(await raises(db, `select student_submit($1, $2)`, [w.student, w.klass])).toMatch(/29 of 30/);
      await db.query(`select student_save_answer($1, $2, 30, 5)`, [w.student, w.klass]);
      await db.query(`select student_save_comment($1, $2, '  Great teacher.  ')`, [w.student, w.klass]);
      await db.query(`select student_submit($1, $2)`, [w.student, w.klass]);

      const r = (await db.query<{ id: string; total_score: number; status: string }>(`select * from responses`))
        .rows[0]!;
      expect(r.status).toBe("submitted");
      expect(r.total_score).toBe(29 * 4 + 5);
      expect(await one(db, `select body from comments`)).toBe("Great teacher.");

      expect(await raises(db, `select student_save_answer($1, $2, 1, 1)`, [w.student, w.klass])).toMatch(
        /already submitted/,
      );
      expect(await raises(db, `update answers set score = 1 where response_id = $1`, [r.id])).toMatch(
        /cannot be changed/,
      );
      expect(await raises(db, `delete from comments`)).toMatch(/cannot be changed/);
      expect(await raises(db, `update responses set total_score = 1`)).toMatch(/cannot be changed/);
      expect(await raises(db, `update responses set status = 'in_progress'`)).toMatch(/cannot be changed/);
      expect(await raises(db, `delete from responses`)).toMatch(/cannot be deleted/);
      expect(await raises(db, `truncate responses cascade`)).toMatch(/cannot be truncated/);
    });

    it("never inserts a response as already submitted", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      expect(
        await raises(db, `insert into responses (period_id, class_id, status) values ($1, $2, 'submitted')`, [
          w.period,
          w.klass,
        ]),
      ).toMatch(/start in progress/);
    });

    it("refuses submit after the period closes", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await answerAll(db, w.student, w.klass);
      await db.query(`select close_period($1, 'test')`, [w.period]);
      expect(await raises(db, `select student_submit($1, $2)`, [w.student, w.klass])).toMatch(/not open/);
    });

    it("hides a class marked 'not my class' and restores it", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await db.query(`select student_set_not_mine($1, $2, true)`, [w.student, w.klass]);
      expect(await raises(db, `select student_save_answer($1, $2, 1, 5)`, [w.student, w.klass])).toMatch(/not open/);
      expect(await one(db, `select period_students_left($1)`, [w.period])).toBe(0);
      await db.query(`select student_set_not_mine($1, $2, false)`, [w.student, w.klass]);
      await db.query(`select student_save_answer($1, $2, 1, 5)`, [w.student, w.klass]);
    });
  });

  describe("voids", () => {
    async function submitted(w: Awaited<ReturnType<typeof world>>) {
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await answerAll(db, w.student, w.klass);
      await db.query(`select student_submit($1, $2)`, [w.student, w.klass]);
      return one<string>(db, `select id from responses`);
    }

    it("needs an admin and a reason; is audited; frees the place to rate again; is final", async () => {
      const w = await world(db);
      const id = await submitted(w);
      expect(
        await raises(db, `update responses set voided_by = $1, void_reason = ' ' where id = $2`, [w.admin, id]),
      ).toMatch(/needs a reason/);
      const stranger = await one<string>(db, `insert into auth.users (email) values ('x@example.test') returning id`);
      expect(
        await raises(db, `update responses set voided_by = $1, void_reason = 'fake' where id = $2`, [stranger, id]),
      ).toMatch(/foreign key|only an SAO/);
      await db.query(`update responses set voided_by = $1, void_reason = 'Hijacked account' where id = $2`, [
        w.admin,
        id,
      ]);
      expect(await one(db, `select voided_at is not null from responses where id = $1`, [id])).toBe(true);
      expect(await one(db, `select action from audit_log order by id desc limit 1`)).toBe("response.void");
      expect(await raises(db, `update responses set void_reason = 'changed' where id = $1`, [id])).toMatch(
        /void cannot be changed/,
      );
      // The student can rate the class again.
      await db.query(`select student_save_answer($1, $2, 1, 3)`, [w.student, w.klass]);
      expect(await one(db, `select count(*)::int from responses`)).toBe(2);
    });
  });

  describe("accounts and logs", () => {
    it("claims a student once and bumps the session version", async () => {
      const w = await world(db);
      expect(await one(db, `select claim_student($1, 'pw-hash')`, [w.student])).toBe(1);
      expect((await db.query(`select claim_student($1, 'again')`, [w.student])).rows[0]).toEqual({
        claim_student: null,
      });
      expect(await one(db, `select bump_student_session($1)`, [w.student])).toBe(2);
      expect(await one(db, `select reset_student_password($1, 'new-hash')`, [w.student])).toBe(3);
      await db.query(`select unclaim_student($1, $2)`, [w.student, w.admin]);
      expect(
        await one(db, `select claimed_at is null and password_hash is null from students where id = $1`, [w.student]),
      ).toBe(true);
    });

    it("keeps the audit log append-only", async () => {
      await db.query(`select audit('system', 'test', null)`);
      expect(await raises(db, `update audit_log set action = 'x'`)).toMatch(/append-only/);
      expect(await raises(db, `delete from audit_log`)).toMatch(/append-only/);
      expect(await raises(db, `truncate audit_log`)).toMatch(/cannot be truncated/);
    });

    it("won't delete a student who submitted a form", async () => {
      const w = await world(db);
      await db.query(`select open_period($1, $2)`, [w.period, w.admin]);
      await answerAll(db, w.student, w.klass);
      await db.query(`select student_submit($1, $2)`, [w.student, w.klass]);
      expect(await raises(db, `delete from students where id = $1`, [w.student])).toMatch(/cannot be deleted/);
    });
  });
});
