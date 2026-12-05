import { beforeEach, describe, expect, it } from "vitest";
import { type Db, freshDb, one } from "./harness";

let db: Db;
beforeEach(async () => {
  db = await freshDb({ seed: false });
});

const fail = (key: string, max = 5) => one<Date | null>(db, "select throttle_fail($1, $2)", [key, max]);
const locked = (...keys: string[]) => one<Date | null>(db, "select throttle_locked($1)", [keys]);
const failures = (key: string) => one<number>(db, "select failures from login_attempts where key = $1", [key]);
/** Moves a key's clock back, as if the minutes had passed. */
const age = (key: string, minutes: number) =>
  db.query(
    `update login_attempts set first_failed_at = first_failed_at - make_interval(mins => $2),
       locked_until = locked_until - make_interval(mins => $2) where key = $1`,
    [key, minutes],
  );

describe("sign-in lockouts", () => {
  it("locks a key on the 5th failure, for 15 minutes", async () => {
    for (let i = 1; i <= 4; i++) expect(await fail("admin:a@ctu.edu.ph:1.2.3.4")).toBeNull();
    expect(await locked("admin:a@ctu.edu.ph:1.2.3.4")).toBeNull();

    const until = await fail("admin:a@ctu.edu.ph:1.2.3.4");
    expect(until).toBeInstanceOf(Date);
    const minutes = await one<number>(
      db,
      "select round(extract(epoch from (locked_until - now())) / 60) from login_attempts where key = $1",
      ["admin:a@ctu.edu.ph:1.2.3.4"],
    );
    expect(Number(minutes)).toBe(15);
    expect(await locked("admin:a@ctu.edu.ph:1.2.3.4")).toEqual(until);
  });

  it("reports the lock if any one of the keys is locked", async () => {
    for (let i = 0; i < 20; i++) await fail("admin-ip:1.2.3.4", 20);
    expect(await locked("admin:new@ctu.edu.ph:1.2.3.4", "admin-ip:1.2.3.4")).toBeInstanceOf(Date);
    expect(await locked("admin:new@ctu.edu.ph:5.6.7.8", "admin-ip:5.6.7.8")).toBeNull();
  });

  it("keeps a running lock when more failures come in, then starts over once it ends", async () => {
    for (let i = 0; i < 5; i++) await fail("totp:u1");
    const until = await fail("totp:u1");
    expect(await failures("totp:u1")).toBe(6);
    expect(await locked("totp:u1")).toEqual(until);

    await age("totp:u1", 16);
    expect(await locked("totp:u1")).toBeNull();
    expect(await fail("totp:u1")).toBeNull();
    expect(await failures("totp:u1")).toBe(1);
  });

  it("forgets failures older than the 15-minute window", async () => {
    for (let i = 0; i < 4; i++) await fail("admin:b@ctu.edu.ph:1.2.3.4");
    await age("admin:b@ctu.edu.ph:1.2.3.4", 16);
    expect(await fail("admin:b@ctu.edu.ph:1.2.3.4")).toBeNull();
    expect(await failures("admin:b@ctu.edu.ph:1.2.3.4")).toBe(1);
  });

  it("clears one key on a right answer, leaving the others", async () => {
    await fail("admin:c@ctu.edu.ph:1.2.3.4");
    await fail("admin-ip:1.2.3.4", 20);
    await db.query("select throttle_clear($1)", ["admin:c@ctu.edu.ph:1.2.3.4"]);
    expect(await one<number>(db, "select count(*)::int from login_attempts")).toBe(1);
  });

  it("prunes rows with nothing left to remember", async () => {
    await fail("old");
    await fail("recent");
    await age("old", 60 * 25);
    expect(await one<number>(db, "select throttle_prune()")).toBe(1);
    expect(await one<string>(db, "select string_agg(key, ',') from login_attempts")).toBe("recent");
  });

  it("is callable by the server only", async () => {
    const who = async (role: string) =>
      one<boolean>(db, "select has_function_privilege($1, 'throttle_fail(text, int, int, int)', 'execute')", [role]);
    expect(await who("service_role")).toBe(true);
    expect(await who("anon")).toBe(false);
    expect(await who("authenticated")).toBe(false);
  });

  it("counts failures for the captcha threshold until the window or the lock runs out", async () => {
    const count = (key: string) => one<number>(db, "select throttle_failures($1)", [key]);
    expect(await count("student:1234567:1.2.3.4")).toBe(0);
    for (let i = 0; i < 3; i++) await fail("student:1234567:1.2.3.4");
    expect(await count("student:1234567:1.2.3.4")).toBe(3);
    await age("student:1234567:1.2.3.4", 16);
    expect(await count("student:1234567:1.2.3.4")).toBe(0);

    for (let i = 0; i < 5; i++) await fail("student:7654321:1.2.3.4");
    expect(await count("student:7654321:1.2.3.4")).toBe(5);
    await age("student:7654321:1.2.3.4", 16);
    expect(await count("student:7654321:1.2.3.4")).toBe(0);
  });
});
