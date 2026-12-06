import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one, raises } from "./harness";
import { world } from "./world";

describe("notifications tables", () => {
  let db: Db;
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => {
    db = await freshDb();
    w = await world(db);
  });

  const notify = (key: string, kind = "open") =>
    db.query(
      `insert into student_notifications (student_id, period_id, key, kind, title, body, link)
       values ($1, $2, $3, $4, 'Faculty evaluation is open', 'Rate your 2 instructors.', '/forms')
       on conflict (student_id, period_id, key) do nothing`,
      [w.student, w.period, key, kind],
    );
  const count = async (table: string) => one<number>(db, `select count(*)::int from ${table}`);
  const subscribe = (endpoint = "https://push.example.test/abc") =>
    db.query(`insert into push_subscriptions (student_id, endpoint, p256dh, auth) values ($1, $2, 'BKey', 'auth')`, [
      w.student,
      endpoint,
    ]);

  it("keeps each notice to once per student, period and key", async () => {
    await notify("open");
    await notify("open");
    await notify("sao:2026-12-10T06:00", "sao_reminder");
    await notify("sao:2026-12-10T12:00", "sao_reminder");
    expect(await count("student_notifications")).toBe(3);
  });

  it("refuses links outside LEAF and unknown kinds", async () => {
    expect(
      await raises(
        db,
        `insert into student_notifications (student_id, period_id, key, kind, title, body, link)
         values ($1, $2, 'x', 'open', 'T', 'B', 'https://evil.example')`,
        [w.student, w.period],
      ),
    ).toMatch(/check/);
    expect(
      await raises(
        db,
        `insert into student_notifications (student_id, period_id, key, kind, title, body, link)
         values ($1, $2, 'x', 'spam', 'T', 'B', '/forms')`,
        [w.student, w.period],
      ),
    ).toMatch(/check/);
    expect(
      await raises(db, `insert into push_subscriptions (student_id, endpoint, p256dh, auth) values ($1, 'http://x', 'k', 'a')`, [
        w.student,
      ]),
    ).toMatch(/check/);
  });

  it("goes with the period and with the student", async () => {
    await notify("open");
    await subscribe();
    await db.query(`delete from student_notifications`); // (submitted forms would block deleting the student)
    await notify("open");
    await db.exec(`alter table responses disable trigger user`);
    await db.query(`delete from evaluation_periods where id = $1`, [w.period]).catch(() => null);
    await db.exec(`alter table responses enable trigger user`);
    await db.query(`delete from students where id = $1`, [w.student]);
    expect(await count("student_notifications")).toBe(0);
    expect(await count("push_subscriptions")).toBe(0);
  });

  it("forgets a student's phones when their sign-in is reset, not on an ordinary log out", async () => {
    await subscribe();
    await db.query(`update students set password_hash = 'x', claimed_at = now() where id = $1`, [w.student]);
    await db.query(`select bump_student_session($1)`, [w.student]); // logging out (the server deletes them itself)
    expect(await count("push_subscriptions")).toBe(1);
    await db.query(`select unclaim_student($1, $2)`, [w.student, w.admin]);
    expect(await count("push_subscriptions")).toBe(0);
  });

  it("moves a shared phone's endpoint to whoever turned reminders on last", async () => {
    await subscribe("https://push.example.test/shared");
    const other = await one<number>(
      db,
      `insert into students (student_id, last_name, first_name, college_id) values ('7654321', 'X', 'Y', $1) returning id`,
      [w.cot],
    );
    await db.query(
      `insert into push_subscriptions (student_id, endpoint, p256dh, auth) values ($1, 'https://push.example.test/shared', 'k2', 'a2')
       on conflict (endpoint) do update set student_id = excluded.student_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      [other],
    );
    expect(await one(db, `select student_id from push_subscriptions`)).toBe(other);
  });
});
