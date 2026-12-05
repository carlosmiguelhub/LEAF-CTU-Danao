import { describe, expect, it } from "vitest";
import type { PartTotals } from "@/modules/sast/aggregate";
import { MIN_FORMS_FOR_DETAIL, instructorDetail, poolTotals } from "./detail";
import { instructorHref, readResultsParams, resultsHref } from "./params";
import { paginateReport } from "./report";
import {
  type ResultPerson,
  buildRows,
  filterRows,
  flaggedCount,
  pageOf,
  resultsCsv,
  sortRows,
  totalsByInstructor,
} from "./table";

const person = (id: number, name: string, collegeId: number, programIds: number[] = [1]): ResultPerson => ({
  instructorId: id,
  name,
  rank: null,
  collegeId,
  collegeCode: collegeId === 1 ? "COT" : "CME",
  collegeName: collegeId === 1 ? "College of Technology" : "College of Management and Entrepreneurship",
  programIds,
});

/** n forms, each part's answers all equal to the given score. */
const totals = (n: number, i: number, ii: number, iii: number): PartTotals[] =>
  [i, ii, iii].map((s, k) => ({ part: (k + 1) as 1 | 2 | 3, forms: n, sum: s * n * 10, answers: n * 10 }));

describe("results params", () => {
  it("reads the URL and falls back to safe values", () => {
    expect(
      readResultsParams({ period: "3", college: "x", show: "flagged", sort: "low", q: "  cruz ", page: "2" }),
    ).toEqual({ period: 3, college: null, program: null, flagged: true, sort: "low", q: "cruz", page: 2 });
    expect(readResultsParams({ sort: "drop table", page: "-1" })).toMatchObject({ sort: "name", page: 1 });
  });

  it("writes it back, resetting the page when a filter changes", () => {
    const p = readResultsParams({ period: "3", page: "4", q: "cruz" });
    expect(resultsHref(p)).toBe("/admin/results?period=3&q=cruz");
    expect(resultsHref(p, { page: 5 })).toBe("/admin/results?period=3&q=cruz&page=5");
    expect(resultsHref({ ...p, page: 4 }, { page: 4 })).toBe("/admin/results?period=3&q=cruz&page=4");
    expect(resultsHref(p, { flagged: true, sort: "high" }, "/admin/results/export")).toBe(
      "/admin/results/export?period=3&show=flagged&sort=high&q=cruz",
    );
    expect(instructorHref(3, 12)).toBe("/admin/results/12?period=3");
  });
});

describe("results table", () => {
  const people = [
    person(1, "CRUZ, ANA", 1, [1, 2]),
    person(2, "ABAD, BEN", 1, [1]),
    person(3, "BAUTISTA, CY", 2, [3]),
    person(4, "DIAZ, DEE", 1, [2]),
  ];
  const sums = new Map([
    [1, totals(4, 5, 5, 5)],
    [2, totals(2, 3, 3, 3)],
    [3, totals(1, 4, 4, 4)],
  ]);
  const rows = buildRows(people, sums);

  it("lists instructors with counted forms, alphabetically", () => {
    expect(rows.map((r) => r.name)).toEqual(["ABAD, BEN", "BAUTISTA, CY", "CRUZ, ANA"]);
    expect(rows[0]!.result.overall).toEqual({ mean: 300, vd: "S" });
    expect(rows[0]!.result.flagged).toBe(true);
    expect(flaggedCount(rows)).toBe(1);
  });

  it("filters by college, program, flagged and name or college code", () => {
    const f = { college: null, program: null, flagged: false, q: "" };
    expect(filterRows(rows, { ...f, college: 1 }).map((r) => r.instructorId)).toEqual([2, 1]);
    expect(filterRows(rows, { ...f, program: 2 }).map((r) => r.instructorId)).toEqual([1]);
    expect(filterRows(rows, { ...f, flagged: true }).map((r) => r.instructorId)).toEqual([2]);
    expect(filterRows(rows, { ...f, q: "baut" }).map((r) => r.instructorId)).toEqual([3]);
    expect(filterRows(rows, { ...f, q: "cme" }).map((r) => r.instructorId)).toEqual([3]);
  });

  it("sorts by overall mean either way, ties by name", () => {
    const tie = buildRows([...people, person(5, "AAA, TIE", 1)], new Map([...sums, [5, totals(9, 3, 3, 3)]]));
    expect(sortRows(tie, "high").map((r) => r.instructorId)).toEqual([1, 3, 5, 2]);
    expect(sortRows(tie, "low").map((r) => r.instructorId)).toEqual([5, 2, 3, 1]);
    expect(sortRows(sortRows(tie, "high"), "name").map((r) => r.name)).toEqual(tie.map((r) => r.name));
  });

  it("pages, pulling a page past the end back in", () => {
    const list = Array.from({ length: 120 }, (_, i) => i);
    expect(pageOf(list, 2).rows[0]).toBe(50);
    expect(pageOf(list, 9)).toMatchObject({ page: 3 });
    expect(pageOf(list, 9).rows).toHaveLength(20);
    expect(pageOf([], 4)).toEqual({ rows: [], page: 1 });
  });

  it("exports the rows with means, VD, forms and whether they are final", () => {
    const csv = resultsCsv(rows, true);
    expect(csv[0]).toHaveLength(14);
    expect(csv[1]).toEqual([
      "1",
      "ABAD, BEN",
      "COT",
      "3.00",
      "S",
      "3.00",
      "S",
      "3.00",
      "S",
      "3.00",
      "S",
      "2",
      "Yes",
      "Provisional (period still open)",
    ]);
    expect(resultsCsv(rows, false)[3]!.at(-1)).toBe("Final");
  });

  it("groups database sums per instructor", () => {
    const m = totalsByInstructor([
      { instructor_id: 7, part: 1, forms: 2, score_sum: 90, answers: 20 },
      { instructor_id: 7, part: 2, forms: 2, score_sum: 80, answers: 20 },
      { instructor_id: 8, part: 1, forms: 1, score_sum: 50, answers: 10 },
    ]);
    expect(m.get(7)).toHaveLength(2);
    expect(m.get(8)).toEqual([{ part: 1, forms: 1, sum: 50, answers: 10 }]);
  });
});

describe("instructor detail", () => {
  const classes = [
    { classId: 2, courseCode: "IT 314", subjectTitle: "Web", section: "BSIT 3B Day", due: 10, submitted: 3 },
    { classId: 1, courseCode: "IT 314", subjectTitle: "Web", section: "BSIT 3A Day", due: 8, submitted: 1 },
    { classId: 3, courseCode: "IT 101", subjectTitle: "Intro", section: "BSIT 1A Day", due: 5, submitted: 0 },
  ];
  const classSums = [
    ...totals(3, 5, 4, 4).map((t) => ({ ...t, classId: 2 })),
    ...totals(1, 3, 3, 3).map((t) => ({ ...t, classId: 1 })),
  ];
  const itemSums = Array.from({ length: 30 }, (_, i) => ({ no: i + 1, forms: 4, sum: i < 10 ? 18 : 15 }));

  it("pools the classes, keeps a per-class breakdown and the response rate", () => {
    const d = instructorDetail({ person: person(1, "CRUZ, ANA", 1), classes, classSums, itemSums, comments: ["Good"] });
    // Part I: (3×50 + 30) / 40 = 4.50; II and III: (3×40 + 30) / 40 = 3.75 → overall 4.00 VS.
    expect(d.result!.parts.map((p) => p.mean)).toEqual([450, 375, 375]);
    expect(d.result!.overall).toEqual({ mean: 400, vd: "VS" });
    expect(d.result!.forms).toBe(4);
    expect(d.classes.map((c) => c.section)).toEqual(["BSIT 1A Day", "BSIT 3A Day", "BSIT 3B Day"]);
    expect(d.classes[0]!.result).toBeNull();
    expect(d.classes[2]!.result!.overall.mean).toBe(434);
    expect(d.rate).toEqual({ submitted: 4, due: 23 });
    expect(d.items[0]!.mean).toBe(450);
    expect(d.items[29]!.mean).toBe(375);
    expect(d.comments).toEqual(["Good"]);
  });

  it("shows no result when nothing was counted", () => {
    const d = instructorDetail({
      person: person(1, "CRUZ, ANA", 1),
      classes,
      classSums: [],
      itemSums: [],
      comments: [],
    });
    expect(d.result).toBeNull();
    expect(d.items).toEqual([]);
  });

  it("hides item means, comments and a class's means under 3 forms, so no student can be picked out", () => {
    const one = instructorDetail({
      person: person(1, "CRUZ, ANA", 1),
      classes: classes.slice(1, 2),
      classSums: totals(1, 5, 4, 3).map((t) => ({ ...t, classId: 1 })),
      itemSums,
      comments: ["Only one student wrote this"],
    });
    expect(one.result!.forms).toBe(1);
    expect(one.detailHidden).toBe(true);
    expect(one.items).toEqual([]);
    expect(one.comments).toEqual([]);
    expect(one.classes[0]).toMatchObject({ forms: 1, hidden: true, result: null });

    const d = instructorDetail({ person: person(1, "CRUZ, ANA", 1), classes, classSums, itemSums, comments: ["Good"] });
    expect(d.detailHidden).toBe(false);
    expect(d.classes.map((c) => [c.forms, c.hidden, !!c.result])).toEqual([
      [0, false, false],
      [1, true, false],
      [3, false, true],
    ]);
    expect(MIN_FORMS_FOR_DETAIL).toBe(3);
  });

  it("pools part totals in part order", () => {
    expect(poolTotals([...totals(1, 5, 5, 5), ...totals(2, 1, 1, 1)].reverse())).toEqual([
      { part: 1, forms: 3, sum: 70, answers: 30 },
      { part: 2, forms: 3, sum: 70, answers: 30 },
      { part: 3, forms: 3, sum: 70, answers: 30 },
    ]);
  });
});

describe("college report pages", () => {
  const sizes = (n: number) => paginateReport(n).map((p) => [p.end - p.start, p.signature]);

  it("puts 56 rows on page 1, then 66 a page, signature on the last", () => {
    expect(sizes(10)).toEqual([[10, true]]);
    expect(sizes(48)).toEqual([[48, true]]);
    expect(sizes(100)).toEqual([
      [56, false],
      [44, true],
    ]);
    expect(sizes(56 + 66 + 20)).toEqual([
      [56, false],
      [66, false],
      [20, true],
    ]);
  });

  it("never leaves the signature block alone: the last rows go over with it", () => {
    expect(sizes(49)).toEqual([
      [46, false],
      [3, true],
    ]);
    expect(sizes(56)).toEqual([
      [53, false],
      [3, true],
    ]);
    expect(sizes(56 + 66)).toEqual([
      [56, false],
      [63, false],
      [3, true],
    ]);
  });

  it("covers every row once, in order", () => {
    for (const n of [1, 47, 49, 57, 121, 122, 123, 300]) {
      const pages = paginateReport(n);
      expect(pages[0]!.start).toBe(0);
      expect(pages.at(-1)!.end).toBe(n);
      for (let i = 1; i < pages.length; i++) expect(pages[i]!.start).toBe(pages[i - 1]!.end);
      expect(pages.filter((p) => p.signature)).toHaveLength(1);
      expect(pages.every((p) => p.end > p.start)).toBe(true);
    }
    expect(() => paginateReport(0)).toThrow();
  });
});
