import { describe, expect, it } from "vitest";
import {
  CAP_MS,
  IDLE_MS,
  TICKET_MS,
  newSession,
  readStudentSecret,
  readStudentSession,
  readTicket,
  renewed,
  signStudentSession,
  signTicket,
} from "./student-session";

const secret = "s".repeat(40);
const t0 = 1_800_000_000_000;

describe("student session cookie", () => {
  it("round-trips a fresh session", async () => {
    const cookie = await signStudentSession(newSession(12, 3, t0), secret);
    expect(await readStudentSession(cookie, t0 + 1000, secret)).toEqual({
      status: "ok",
      session: { sid: 12, v: 3, iat: t0, seen: t0 },
    });
  });

  it("expires after 2 idle hours, and after 12 hours however active", async () => {
    const cookie = await signStudentSession(newSession(12, 3, t0), secret);
    expect((await readStudentSession(cookie, t0 + IDLE_MS + 1, secret)).status).toBe("expired");
    const busy = await signStudentSession({ sid: 12, v: 3, iat: t0, seen: t0 + CAP_MS }, secret);
    expect((await readStudentSession(busy, t0 + CAP_MS + 1, secret)).status).toBe("expired");
  });

  it("refuses tampering, another secret, a ticket, and clock games", async () => {
    const cookie = await signStudentSession(newSession(12, 3, t0), secret);
    const [body, sig] = cookie.split(".");
    const forged = Buffer.from(JSON.stringify({ sid: 13, v: 3, iat: t0, seen: t0 })).toString("base64url");
    expect((await readStudentSession(`${forged}.${sig}`, t0, secret)).status).toBe("invalid");
    expect((await readStudentSession(`${body}.${sig}x`, t0, secret)).status).toBe("invalid");
    expect((await readStudentSession(cookie, t0, "x".repeat(40))).status).toBe("invalid");
    expect((await readStudentSession(await signTicket(12, "claim", t0, secret), t0, secret)).status).toBe("invalid");
    const future = await signStudentSession({ sid: 12, v: 3, iat: t0, seen: t0 + 3_600_000 }, secret);
    expect((await readStudentSession(future, t0, secret)).status).toBe("invalid");
    expect((await readStudentSession(undefined, t0, secret)).status).toBe("invalid");
  });

  it("renews the idle clock at most once a minute", () => {
    const s = newSession(12, 3, t0);
    expect(renewed(s, t0 + 30_000)).toBeNull();
    expect(renewed(s, t0 + 60_000)).toEqual({ ...s, seen: t0 + 60_000 });
  });

  it("only accepts a real secret", () => {
    expect(readStudentSecret({ STUDENT_SESSION_SECRET: "placeholder-change-me" })).toBeNull();
    expect(readStudentSecret({ STUDENT_SESSION_SECRET: "short" })).toBeNull();
    expect(readStudentSecret({ STUDENT_SESSION_SECRET: secret })).toBe(secret);
  });
});

describe("step-1 ticket", () => {
  it("carries the student to step 2 for 10 minutes, for one purpose only", async () => {
    const t = await signTicket(12, "claim", t0, secret);
    expect(await readTicket(t, "claim", t0 + 1000, secret)).toEqual({ sid: 12, purpose: "claim", exp: t0 + TICKET_MS });
    expect(await readTicket(t, "reset", t0, secret)).toBeNull();
    expect(await readTicket(t, "claim", t0 + TICKET_MS + 1, secret)).toBeNull();
    expect(await readTicket(await signStudentSession(newSession(12, 3, t0), secret), "claim", t0, secret)).toBeNull();
  });
});
