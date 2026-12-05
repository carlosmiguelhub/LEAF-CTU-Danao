import { describe, expect, it } from "vitest";
import { type Draft, afterSaved, draftKey, mergeDraft, pendingChanges, withChange } from "./drafts";

const ref = { student: 7, period: 3, classId: 41 };

describe("drafts", () => {
  it("keys a draft by student, period and class", () => {
    expect(draftKey(ref)).toBe("7:3:41");
  });

  it("records taps and comment edits", () => {
    let d = withChange(undefined, ref, { kind: "answer", item: 2, score: 5 }, 1);
    d = withChange(d, ref, { kind: "answer", item: 2, score: 4 }, 2);
    d = withChange(d, ref, { kind: "comment", text: "Good" }, 3);
    expect(d).toEqual({ ...ref, key: "7:3:41", answers: { 2: 4 }, comment: "Good", updatedAt: 3 });
  });

  it("drops a change once saved, but keeps a newer value", () => {
    const d = withChange(undefined, ref, { kind: "answer", item: 1, score: 5 }, 1);
    const d2 = withChange(d, ref, { kind: "answer", item: 2, score: 3 }, 2);
    // Item 1 saved: item 2 is still waiting.
    expect(afterSaved(d2, { kind: "answer", item: 1, score: 5 })?.answers).toEqual({ 2: 3 });
    // The student changed item 2 to 1 while the save of 3 was in flight: 1 stays.
    const d3 = withChange(d2, ref, { kind: "answer", item: 2, score: 1 }, 3);
    expect(afterSaved(d3, { kind: "answer", item: 2, score: 3 })?.answers).toEqual({ 1: 5, 2: 1 });
  });

  it("is gone when nothing is left to send", () => {
    const d = withChange(undefined, ref, { kind: "comment", text: "" }, 1);
    expect(afterSaved(d, { kind: "comment", text: "" })).toBeNull();
    expect(afterSaved(undefined, { kind: "comment", text: "x" })).toBeNull();
  });

  it("lists unsent changes in item order, comment last", () => {
    const d: Draft = { ...ref, key: "k", answers: { 12: 4, 3: 5 }, comment: "Hi", updatedAt: 0 };
    expect(pendingChanges(d)).toEqual([
      { kind: "answer", item: 3, score: 5 },
      { kind: "answer", item: 12, score: 4 },
      { kind: "comment", text: "Hi" },
    ]);
    expect(pendingChanges(undefined)).toEqual([]);
  });

  it("merges this phone's unsent changes over the server's copy", () => {
    const server = { answers: { 1: 5 as const, 2: 4 as const }, comment: "From server" };
    expect(mergeDraft(server, undefined)).toEqual({ ...server, pending: [] });
    const d: Draft = { ...ref, key: "k", answers: { 2: 1, 3: 3 }, updatedAt: 0 };
    const m = mergeDraft(server, d);
    expect(m.answers).toEqual({ 1: 5, 2: 1, 3: 3 });
    expect(m.comment).toBe("From server");
    expect(m.pending).toHaveLength(2);
    expect(mergeDraft(server, { ...d, comment: "" }).comment).toBe("");
  });
});
