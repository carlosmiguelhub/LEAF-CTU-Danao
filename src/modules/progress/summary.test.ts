import { describe, expect, it } from "vitest";
import {
  type ProgressRow,
  byCollege,
  bySection,
  mayorLink,
  percent,
  reminderRows,
  rosterStatus,
  showPercent,
  tally,
} from "./summary";

const row = (studentId: number, sectionId: number, o: Partial<ProgressRow> = {}): ProgressRow => ({
  studentId,
  sectionId,
  due: 2,
  submitted: 0,
  started: 0,
  notMine: 0,
  claimed: true,
  ...o,
});

describe("progress", () => {
  it("gives each student one roster status", () => {
    expect(rosterStatus(row(1, 1, { claimed: false }))).toBe("not_signed_in");
    expect(rosterStatus(row(1, 1))).toBe("not_started");
    expect(rosterStatus(row(1, 1, { started: 1 }))).toBe("in_progress");
    expect(rosterStatus(row(1, 1, { submitted: 1 }))).toBe("in_progress");
    expect(rosterStatus(row(1, 1, { submitted: 2 }))).toBe("done");
    // Marked every class "not my class": nothing left to do.
    expect(rosterStatus(row(1, 1, { due: 0, notMine: 2, claimed: false }))).toBe("done");
  });

  it("counts a student once across sections, done only when every section is done", () => {
    const t = tally([row(1, 10, { submitted: 2 }), row(1, 11, { due: 1 }), row(2, 10, { submitted: 2 })]);
    expect(t).toMatchObject({ students: 2, done: 1, formsDue: 5, formsSubmitted: 4 });
    expect(t.byStatus).toEqual({ not_signed_in: 0, not_started: 0, in_progress: 1, done: 1 });
  });

  it("puts the sections furthest behind first", () => {
    const sections = [
      { id: 10, code: "BSIT 3A Day", collegeId: 1 },
      { id: 11, code: "BSIT 3B Day", collegeId: 1 },
      { id: 12, code: "BSCE 1A Day", collegeId: 2 },
      { id: 13, code: "Empty", collegeId: 2 },
    ];
    const rows = [
      row(1, 10, { submitted: 2 }),
      row(2, 10),
      row(3, 11),
      row(4, 11),
      row(5, 11, { submitted: 2 }),
      row(6, 12),
    ];
    expect(bySection(rows, sections).map((s) => [s.code, s.left])).toEqual([
      ["BSCE 1A Day", 1],
      ["BSIT 3B Day", 2],
      ["BSIT 3A Day", 1],
    ]);
    const colleges = [
      { id: 2, code: "COE", name: "Engineering" },
      { id: 1, code: "COT", name: "Technology" },
      { id: 3, code: "CME", name: "None" },
    ];
    expect(byCollege(rows, sections, colleges).map((c) => [c.code, c.tally.done, c.tally.students])).toEqual([
      ["COE", 0, 1],
      ["COT", 2, 5],
    ]);
  });

  it("shows percentages to one decimal", () => {
    expect(percent(842, 1000)).toBe(84.2);
    expect(percent(2, 3)).toBe(66.7);
    expect(percent(0, 0)).toBe(0);
    expect(showPercent(1, 8)).toBe("12.5%");
  });

  it("lists only students not done for the reminder CSV", () => {
    const rows = reminderRows([
      { studentId: "2", name: "Zamora, A.", sections: ["BSIT 3A Day"], left: 1, status: "in_progress" },
      { studentId: "1", name: "Abad, B.", sections: ["BSIT 3A Day"], left: 3, status: "not_signed_in" },
      { studentId: "3", name: "Cruz, C.", sections: ["BSCE 1A Day"], left: 0, status: "done" },
    ]);
    expect(rows).toEqual([
      ["Student ID", "Name", "Section", "Forms left", "Status"],
      ["1", "Abad, B.", "BSIT 3A Day", "3", "Not signed in"],
      ["2", "Zamora, A.", "BSIT 3A Day", "1", "In progress"],
    ]);
  });

  it("builds the class mayor's link", () => {
    expect(mayorLink("https://leaf.example", "BSIT 3A Day")).toBe("https://leaf.example/login?s=BSIT%203A%20Day");
  });
});

describe("progress URL", () => {
  it("reads and writes the page state", async () => {
    const { progressHref, readProgressParams } = await import("./params");
    const p = readProgressParams({ period: "4", college: "2", view: "instructors", section: "-1" });
    expect(p).toEqual({ period: 4, college: 2, view: "instructors", section: null });
    expect(progressHref(p, { view: "sections", section: 7 })).toBe("/admin/progress?period=4&college=2&section=7");
    expect(progressHref(readProgressParams({}))).toBe("/admin/progress");
  });
});
