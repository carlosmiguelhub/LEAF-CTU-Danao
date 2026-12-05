import { describe, expect, it } from "vitest";
import { readAuthConfig } from "./config";
import { IDLE_MINUTES, checkSeen, sessionIdOf, signSeen } from "./idle";
import { adminKeys, clientIp, lockMessage } from "./limits";
import { newPasswordSchema, signInSchema, verifySchema } from "./schemas";
import { type AdminFacts, STEP_PATH, nextStep } from "./steps";

const SECRET = "x".repeat(32);

describe("readAuthConfig", () => {
  const real = {
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "eyJhbGciOi.real.key",
    ADMIN_SESSION_SECRET: SECRET,
  };

  it("is null while any value is a placeholder", () => {
    expect(readAuthConfig({ ...real, NEXT_PUBLIC_SUPABASE_URL: "https://your-project-ref.supabase.co" })).toBeNull();
    expect(readAuthConfig({ ...real, NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key" })).toBeNull();
    expect(readAuthConfig({ ...real, ADMIN_SESSION_SECRET: "placeholder-change-me" })).toBeNull();
    expect(readAuthConfig({})).toBeNull();
  });

  it("refuses an idle secret shorter than 32 characters", () => {
    expect(readAuthConfig({ ...real, ADMIN_SESSION_SECRET: "short" })).toBeNull();
  });

  it("returns the values once they are real", () => {
    expect(readAuthConfig(real)).toEqual({
      url: real.NEXT_PUBLIC_SUPABASE_URL,
      anonKey: real.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      idleSecret: SECRET,
    });
  });
});

describe("nextStep", () => {
  const ok: AdminFacts = {
    signedIn: true,
    idle: false,
    isAdmin: true,
    hasFactor: true,
    aal: "aal2",
    mustChoosePassword: false,
  };

  it("lets a signed-in admin with 2FA and their own password in", () => {
    expect(nextStep(ok)).toBe("ok");
  });

  it("walks a brand-new admin through authenticator then password", () => {
    const first = { ...ok, hasFactor: false, aal: "aal1", mustChoosePassword: true };
    expect(nextStep(first)).toBe("enroll");
    expect(nextStep({ ...first, hasFactor: true, aal: "aal2" })).toBe("password");
  });

  it("asks for the code on every sign-in (aal1 with a factor)", () => {
    expect(nextStep({ ...ok, aal: "aal1" })).toBe("verify");
  });

  it("refuses a Supabase user who is not in the admins table, even with 2FA", () => {
    expect(nextStep({ ...ok, isAdmin: false })).toBe("refused");
  });

  it("checks sign-in and idleness before anything else", () => {
    expect(nextStep({ ...ok, signedIn: false })).toBe("login");
    expect(nextStep({ ...ok, idle: true })).toBe("idle");
    expect(nextStep({ ...ok, idle: true, isAdmin: false })).toBe("idle");
  });

  it("never sends a password step before 2FA is passed", () => {
    expect(nextStep({ ...ok, aal: "aal1", mustChoosePassword: true })).toBe("verify");
  });

  it("has a page for every step", () => {
    expect(STEP_PATH.ok).toBe("/admin");
    expect(Object.values(STEP_PATH).every((p) => p.startsWith("/admin"))).toBe(true);
  });
});

describe("idle cookie", () => {
  const now = 1_800_000_000_000;

  it("is fresh for 30 minutes, then expired", async () => {
    const v = await signSeen("sess-1", now, SECRET);
    expect(await checkSeen(v, "sess-1", now + IDLE_MINUTES * 60_000, SECRET)).toBe("fresh");
    expect(await checkSeen(v, "sess-1", now + IDLE_MINUTES * 60_000 + 1, SECRET)).toBe("expired");
  });

  it("is invalid for another session, a tampered time, another secret, or nothing", async () => {
    const v = await signSeen("sess-1", now, SECRET);
    expect(await checkSeen(v, "sess-2", now, SECRET)).toBe("invalid");
    expect(await checkSeen(v.replace(String(now), String(now + 1)), "sess-1", now, SECRET)).toBe("invalid");
    expect(await checkSeen(v, "sess-1", now, "y".repeat(32))).toBe("invalid");
    expect(await checkSeen(undefined, "sess-1", now, SECRET)).toBe("invalid");
    expect(await checkSeen("garbage", "sess-1", now, SECRET)).toBe("invalid");
  });

  it("refuses a time from the future", async () => {
    const v = await signSeen("sess-1", now + 10 * 60_000, SECRET);
    expect(await checkSeen(v, "sess-1", now, SECRET)).toBe("invalid");
  });

  it("reads the session id from an access token", () => {
    const payload = Buffer.from(JSON.stringify({ sub: "u1", session_id: "sess-9" })).toString("base64url");
    expect(sessionIdOf(`h.${payload}.sig`)).toBe("sess-9");
    expect(sessionIdOf("not-a-jwt")).toBeNull();
    expect(sessionIdOf("h.!!!.sig")).toBeNull();
  });
});

describe("sign-in limits", () => {
  it("keys the password counter by lower-cased email and IP", () => {
    expect(adminKeys.password(" Maria@CTU.edu.ph ", "1.2.3.4")).toBe("admin:maria@ctu.edu.ph:1.2.3.4");
    expect(adminKeys.ip("1.2.3.4")).toBe("admin-ip:1.2.3.4");
    expect(adminKeys.totp("u1")).toBe("totp:u1");
  });

  it("takes the client IP from the first x-forwarded-for entry", () => {
    const h = (o: Record<string, string>) => ({ get: (n: string) => o[n] ?? null });
    expect(clientIp(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientIp(h({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1");
    expect(clientIp(h({}))).toBe("unknown");
    expect(clientIp(h({ "x-forwarded-for": "evil:<script>" }))).toBe("unknown");
  });

  it("says how long the lock has left, rounded up", () => {
    const now = new Date("2026-12-05T10:00:00Z");
    expect(lockMessage(new Date("2026-12-05T10:14:01Z"), now)).toBe("Too many tries. Try again in 15 minutes.");
    expect(lockMessage(new Date("2026-12-05T10:00:20Z"), now)).toBe("Too many tries. Try again in 1 minute.");
  });
});

describe("input rules", () => {
  it("normalises the email and needs a password", () => {
    expect(signInSchema.parse({ email: " Maria@CTU.edu.ph ", password: "x" }).email).toBe("maria@ctu.edu.ph");
    expect(signInSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.ph", password: "" }).success).toBe(false);
  });

  it("accepts a 6-digit code with a space in it, and nothing else", () => {
    expect(verifySchema.parse({ code: "123 456" }).code).toBe("123456");
    expect(verifySchema.safeParse({ code: "12345" }).success).toBe(false);
    expect(verifySchema.safeParse({ code: "12345a" }).success).toBe(false);
  });

  it("needs a 12+ character password typed the same twice", () => {
    expect(newPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false);
    expect(newPasswordSchema.safeParse({ password: "a".repeat(12), confirm: "a".repeat(11) }).success).toBe(false);
    expect(
      newPasswordSchema.safeParse({ password: `  ${"a".repeat(10)}  `, confirm: `  ${"a".repeat(10)}  ` }).success,
    ).toBe(false);
    expect(
      newPasswordSchema.safeParse({ password: "correct horse battery", confirm: "correct horse battery" }).success,
    ).toBe(true);
  });
});
