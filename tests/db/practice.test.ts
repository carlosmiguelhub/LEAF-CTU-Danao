import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one } from "./harness";
import { world } from "./world";

const script = (name: string) => readFileSync(join(__dirname, "../../supabase/practice", name), "utf8");
const count = (db: Db, table: string) => one<number>(db, `select count(*)::int from ${table}`);

describe("practice resets (supabase/practice)", () => {
  let db: Db;
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => {
    db = await freshDb();
    w = await world(db);
    for (let i = 1; i <= 30; i++) await db.query(`select student_save_answer($1, $2, $3, 4)`, [w.student, w.b, i]);
    await db.query(`select student_save_comment($1, $2, 'Good')`, [w.student, w.b]);
    await db.query(`select student_submit($1, $2)`, [w.student, w.b]);
    await db.query(`select student_save_answer($1, $2, 1, 5)`, [w.student, w.a]);
  });

  it("reset-forms deletes periods and forms, submitted ones too, and keeps everything else", async () => {
    const students = await count(db, "students");
    const classes = await count(db, "classes");
    await db.exec(script("reset-forms.sql"));
    for (const t of ["responses", "answers", "comments", "not_my_class", "period_classes", "period_colleges"]) {
      expect(await count(db, t), t).toBe(0);
    }
    expect(await count(db, "evaluation_periods")).toBe(0);
    expect(await count(db, "students")).toBe(students);
    expect(await count(db, "classes")).toBe(classes);
    // The locks are back on.
    expect(
      await one(
        db,
        `select count(*)::int from pg_trigger
          where tgname in ('responses_x_lock', 'answers_lock', 'comments_lock') and tgenabled = 'O'`,
      ),
    ).toBe(3);
  });

  it("reset-imports deletes every imported record, period and form, and keeps the rest", async () => {
    await db.query(
      `insert into import_batches (semester_id, kind, file_name, status)
       select id, 'students', 'students.csv', 'published' from semesters limit 1`,
    );
    await db.query(`insert into problem_reports (student_id, page, message) values ($1, '/forms', 'Stuck')`, [
      w.student,
    ]);
    await db.query(
      `insert into login_attempts (key, failures, first_failed_at) values ('student:1234567:1.2.3.4', 3, now())`,
    );
    await db.query(`insert into login_attempts (key, failures, first_failed_at) values ('admin-ip:1.2.3.4', 2, now())`);
    const kept = Object.fromEntries(
      await Promise.all(
        ["colleges", "programs", "semesters", "admins", "settings", "audit_log", "problem_reports"].map(
          async (t) => [t, await count(db, t)] as const,
        ),
      ),
    );

    await db.exec(script("reset-imports.sql"));

    for (const t of [
      "students",
      "instructors",
      "subjects",
      "sections",
      "classes",
      "student_sections",
      "enrolments",
      "import_batches",
      "evaluation_periods",
      "period_classes",
      "responses",
      "answers",
      "comments",
    ]) {
      expect(await count(db, t), t).toBe(0);
    }
    for (const [t, n] of Object.entries(kept)) expect(await count(db, t), t).toBe(n);
    expect(await count(db, "problem_reports where student_id is not null")).toBe(0);
    expect(await count(db, "login_attempts where key like 'student%'")).toBe(0);
    expect(await count(db, "login_attempts where key like 'admin%'")).toBe(1);
    expect(
      await one(
        db,
        `select count(*)::int from pg_trigger
          where tgname in ('responses_x_lock', 'answers_lock', 'comments_lock') and tgenabled = 'O'`,
      ),
    ).toBe(3);
  });

  it("reset-student-sign-ins makes students activate again", async () => {
    await db.query(`update students set claimed_at = now(), password_hash = 'x', consent_at = now()`);
    await db.query(`insert into login_attempts (key, failures, first_failed_at) values ('student:1', 3, now())`);
    await db.exec(script("reset-student-sign-ins.sql"));
    expect(await count(db, "students where claimed_at is not null or password_hash is not null")).toBe(0);
    expect(await count(db, "login_attempts")).toBe(0);
  });

  it("all three refuse a database with a real-sized student list, and change nothing", async () => {
    await db.query(
      `insert into students (student_id, last_name, first_name, college_id)
       select lpad((9000000 + g)::text, 7, '0'), 'Many', 'Student', (select college_id from students limit 1)
       from generate_series(1, 201) g`,
    );
    for (const file of ["reset-forms.sql", "reset-student-sign-ins.sql", "reset-imports.sql"]) {
      const error = await db.exec(script(file)).then(
        () => "ran",
        (e: Error) => e.message,
      );
      expect(error).toMatch(/real student list/);
      await db.exec("rollback");
    }
    expect(await count(db, "responses")).toBe(2);
    expect(await count(db, "evaluation_periods")).toBeGreaterThan(0);
  });
});
