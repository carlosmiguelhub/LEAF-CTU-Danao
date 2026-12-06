import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { studentRefusal } from "./messages";
import { type QueueStatus, SaveQueue, type SendResult } from "./queue";
import { type FormCard, byInstructor, progress } from "./summary";

const card = (classId: number, instructor: string, status: FormCard["status"]): FormCard => ({
  classId,
  courseCode: `IT ${classId}`,
  title: "T",
  instructor,
  section: "BSIT 3A Day",
  status,
  answered: 0,
});

describe("My forms summary", () => {
  const cards = [
    card(1, "Abad, A.", "done"),
    card(2, "Abad, A.", "not_started"),
    card(3, "Bautista, B.", "in_progress"),
    card(4, "Cruz, C.", "not_mine"),
  ];

  it("groups by instructor and leaves out 'not my class'", () => {
    expect(byInstructor(cards).map((g) => [g.instructor, g.cards.map((c) => c.classId)])).toEqual([
      ["Abad, A.", [1, 2]],
      ["Bautista, B.", [3]],
    ]);
  });

  it("counts done of mine, estimates minutes, continues a started form first", () => {
    expect(progress(cards)).toMatchObject({ done: 1, total: 3, minutesLeft: 6 });
    expect(progress(cards).next?.classId).toBe(3);
    expect(progress([card(1, "A", "done"), card(2, "A", "not_mine")])).toMatchObject({
      done: 1,
      total: 1,
      minutesLeft: 0,
      next: null,
    });
  });
});

describe("student refusals", () => {
  it("words the database's refusals for students", () => {
    expect(studentRefusal("this form was already submitted")).toEqual({
      error: "You already submitted this form.",
      final: true,
    });
    expect(studentRefusal("this class is not open for rating").final).toBe(true);
    expect(studentRefusal("the evaluation period is not open").final).toBe(true);
    expect(studentRefusal("only 29 of 30 items are answered")).toEqual({
      error: "Answer all 30 statements before submitting.",
      final: false,
    });
    expect(studentRefusal("fetch failed").final).toBe(false);
  });
});

describe("autosave queue", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const ok = (): Promise<SendResult> => Promise.resolve({ ok: true });

  it("sends one request at a time, in order", async () => {
    const log: string[] = [];
    let release!: () => void;
    const slow = () =>
      new Promise<SendResult>((r) => {
        log.push("a:start");
        release = () => r({ ok: true });
      });
    const q = new SaveQueue();
    q.put("a", slow);
    q.put("b", async () => (log.push("b"), { ok: true }));
    await vi.advanceTimersByTimeAsync(0);
    expect(log).toEqual(["a:start"]);
    release();
    expect(await q.flush()).toBe(true);
    expect(log).toEqual(["a:start", "b"]);
  });

  it("keeps only the newest waiting value per key", async () => {
    const sent: number[] = [];
    const q = new SaveQueue();
    let release!: () => void;
    q.put("first", () => new Promise((r) => (release = () => r({ ok: true }))));
    for (const v of [3, 4, 5]) q.put("item:1", async () => (sent.push(v), { ok: true }));
    expect(q.pending).toBe(2);
    release();
    await q.flush();
    expect(sent).toEqual([5]);
  });

  it("does not drop a newer value that arrived while the older one was in flight", async () => {
    const sent: number[] = [];
    const q = new SaveQueue();
    let release!: () => void;
    q.put("item:1", () => new Promise((r) => (sent.push(1), (release = () => r({ ok: true })))));
    await vi.advanceTimersByTimeAsync(0);
    q.put("item:1", async () => (sent.push(2), { ok: true }));
    release();
    await q.flush();
    expect(sent).toEqual([1, 2]);
  });

  it("retries with backoff and reports it", async () => {
    const statuses: QueueStatus["kind"][] = [];
    let calls = 0;
    const flaky = async (): Promise<SendResult> => (++calls < 3 ? { ok: false, error: "offline" } : { ok: true });
    const q = new SaveQueue((s) => statuses.push(s.kind));
    q.put("item:1", flaky);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(calls).toBe(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(calls).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toBe(3);
    expect(statuses).toContain("retrying");
    expect(statuses.at(-1)).toBe("saved");
  });

  it("schedules a retry with the browser's setTimeout, which refuses to run as a method", async () => {
    // Browsers throw "Illegal invocation" when setTimeout is called with `this` set to another object.
    const real = globalThis.setTimeout;
    const strict = vi.fn(function (this: unknown, fn: () => void, ms: number) {
      if (this !== undefined && this !== globalThis) throw new TypeError("Illegal invocation");
      return real(fn, ms);
    });
    vi.stubGlobal("setTimeout", strict);
    try {
      let calls = 0;
      const q = new SaveQueue();
      q.put("x", async () => (++calls < 2 ? { ok: false, error: "offline" } : { ok: true }));
      await vi.advanceTimersByTimeAsync(1000);
      expect(strict).toHaveBeenCalled();
      expect(calls).toBe(2);
      expect(q.pending).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("treats a thrown send (network error) as a retryable failure", async () => {
    let calls = 0;
    const q = new SaveQueue();
    q.put("x", async () => {
      if (++calls === 1) throw new Error("network");
      return { ok: true };
    });
    const done = q.flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await done).toBe(true);
    expect(calls).toBe(2);
  });

  it("stops for good on a final refusal", async () => {
    let last: QueueStatus | null = null;
    const q = new SaveQueue((s) => (last = s));
    q.put("item:1", async () => ({ ok: false, error: "closed", final: true }));
    expect(await q.flush()).toBe(false);
    expect(last).toEqual({ kind: "stopped", error: "closed" });
    q.put("item:2", ok);
    expect(q.pending).toBe(0);
  });

  it("retryNow sends at once and restarts the backoff (back online)", async () => {
    let calls = 0;
    const q = new SaveQueue();
    q.put("x", async () => (++calls < 4 ? { ok: false, error: "offline" } : { ok: true }));
    await vi.advanceTimersByTimeAsync(1000 + 2000);
    expect(calls).toBe(3); // next try in 4 s
    q.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(4);
    expect(q.pending).toBe(0);
    q.retryNow(); // nothing waiting: no-op
  });

  it("flush retries right away instead of waiting out the backoff", async () => {
    let calls = 0;
    const q = new SaveQueue();
    q.put("x", async () => (++calls === 1 ? { ok: false, error: "offline" } : { ok: true }));
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(1);
    expect(await q.flush()).toBe(true);
    expect(calls).toBe(2);
  });
});
