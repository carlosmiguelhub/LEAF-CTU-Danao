import { describe, expect, it } from "vitest";
import { dueNotices, nextReminderAt, sumByStudent, withFormsLeft } from "./due";
import { type NoticeKind, daysBetween, isDaytime, notice } from "./messages";
import { keyBytes, reminderState } from "./phone";

// Manila is UTC+8 all year.
const manila = (iso: string) => new Date(`${iso}+08:00`);

describe("notice wording", () => {
  const kinds: NoticeKind[] = ["open", "two_days", "last_day", "receipt", "sao_reminder"];

  it("says counts and dates only: no instructor, subject or score", () => {
    for (const kind of kinds) {
      const n = notice(kind, { left: 2, total: 5, closesAt: "2026-12-20T15:59:00Z" });
      expect(n.title.length).toBeLessThanOrEqual(80);
      expect(n.body.length).toBeLessThanOrEqual(200);
      expect(`${n.title} ${n.body}`).not.toMatch(/\d\.\d\d|score|rating of/i);
      expect(n.link).toMatch(/^\/(forms|receipt)$/);
    }
  });

  it("reads naturally", () => {
    const at = "2026-12-20T15:59:00Z"; // Dec 20, 11:59 PM in Manila
    expect(notice("open", { left: 5, total: 5, closesAt: at }).body).toBe(
      "Rate your 5 instructors by Dec 20. It takes about 15 minutes.",
    );
    expect(notice("two_days", { left: 1, total: 5, closesAt: at }).body).toBe(
      "You have 1 form left. It takes about 3 minutes.",
    );
    expect(notice("last_day", { left: 2, total: 5, closesAt: at }).body).toBe(
      "2 forms left. The evaluation closes today at 11:59 PM.",
    );
    expect(notice("open", { left: 1, total: 1, closesAt: null }).body).toBe(
      "Rate your 1 instructor. It takes about 3 minutes.",
    );
    expect(notice("receipt", { left: 0, total: 3, closesAt: null }).link).toBe("/receipt");
  });
});

describe("Manila days", () => {
  it("counts calendar days in Manila, not UTC", () => {
    // 11 PM Dec 18 in Manila is still Dec 18 there (but Dec 18 15:00 UTC).
    expect(daysBetween(manila("2026-12-18T23:00:00"), manila("2026-12-20T23:59:00"))).toBe(2);
    expect(daysBetween(manila("2026-12-20T08:00:00"), manila("2026-12-20T23:59:00"))).toBe(0);
    expect(daysBetween(manila("2026-12-19T00:30:00"), manila("2026-12-20T23:59:00"))).toBe(1);
  });

  it("knows daytime in Manila", () => {
    expect(isDaytime(manila("2026-12-18T08:00:00"))).toBe(true);
    expect(isDaytime(manila("2026-12-18T19:59:00"))).toBe(true);
    expect(isDaytime(manila("2026-12-18T20:00:00"))).toBe(false);
    expect(isDaytime(manila("2026-12-18T07:59:00"))).toBe(false);
  });
});

describe("who gets which notice", () => {
  const closesAt = manila("2026-12-20T23:59:00").toISOString();
  const students = [
    { studentId: 1, total: 5, submitted: 0 },
    { studentId: 2, total: 3, submitted: 3 }, // finished: nothing
    { studentId: 3, total: 4, submitted: 1 },
    { studentId: 4, total: 0, submitted: 0 }, // everything "not my class": nothing
  ];
  const kinds = (now: string) =>
    dueNotices(manila(now), { started: true, closesAt }, students).map((d) => `${d.studentId}:${d.kind}`);

  it("tells only students with forms left that it is open", () => {
    expect(kinds("2026-12-10T08:00:00")).toEqual(["1:open", "3:open"]);
  });

  it("adds '2 days left' two days before the closing day, and 'last day' on it", () => {
    expect(kinds("2026-12-18T08:00:00")).toEqual(["1:open", "1:two_days", "3:open", "3:two_days"]);
    expect(kinds("2026-12-19T08:00:00")).toEqual(["1:open", "3:open"]);
    expect(kinds("2026-12-20T08:00:00")).toEqual(["1:open", "1:last_day", "3:open", "3:last_day"]);
  });

  it("says nothing before the start or after the close", () => {
    expect(dueNotices(manila("2026-12-10T08:00:00"), { started: false, closesAt }, students)).toEqual([]);
    expect(kinds("2026-12-21T08:00:00")).toEqual([]);
  });

  it("carries the counts for the text", () => {
    expect(dueNotices(manila("2026-12-10T08:00:00"), { started: true, closesAt: null }, students)[1]).toEqual({
      studentId: 3,
      kind: "open",
      left: 3,
      total: 4,
    });
  });

  it("adds up a student's sections", () => {
    const rows = [
      { studentId: 7, due: 3, submitted: 1 },
      { studentId: 7, due: 2, submitted: 2 },
      { studentId: 8, due: 1, submitted: 1 },
    ];
    expect(sumByStudent(rows)).toEqual([
      { studentId: 7, total: 5, submitted: 3 },
      { studentId: 8, total: 1, submitted: 1 },
    ]);
    expect(withFormsLeft(sumByStudent(rows))).toEqual([{ studentId: 7, left: 2, total: 5 }]);
  });

  it("allows the SAO's reminder once every 6 hours", () => {
    const now = new Date("2026-12-10T06:00:00Z");
    expect(nextReminderAt(null, now)).toBeNull();
    expect(nextReminderAt("2026-12-10T01:00:00Z", now)?.toISOString()).toBe("2026-12-10T07:00:00.000Z");
    expect(nextReminderAt("2026-12-09T23:00:00Z", now)).toBeNull();
  });
});

describe("phone reminder state", () => {
  const base = {
    configured: true,
    ios: false,
    standalone: false,
    supported: true,
    workerReady: true,
    permission: "default" as NotificationPermission,
    subscribed: false,
  };

  it("walks through what the card shows", () => {
    expect(reminderState(base)).toBe("off");
    expect(reminderState({ ...base, permission: "granted", subscribed: true })).toBe("on");
    expect(reminderState({ ...base, permission: "granted", subscribed: false })).toBe("off");
    expect(reminderState({ ...base, permission: "denied" })).toBe("blocked");
    expect(reminderState({ ...base, workerReady: false })).toBe("not_ready");
    expect(reminderState({ ...base, supported: false })).toBe("unsupported");
    expect(reminderState({ ...base, configured: false })).toBe("not_configured");
  });

  it("asks iPhone users to add LEAF to the Home Screen first", () => {
    expect(reminderState({ ...base, ios: true, supported: false })).toBe("ios_install");
    expect(reminderState({ ...base, ios: true, standalone: true })).toBe("off");
  });

  it("decodes the public key", () => {
    expect([...keyBytes("AQID_-8")]).toEqual([1, 2, 3, 255, 239]);
  });
});
