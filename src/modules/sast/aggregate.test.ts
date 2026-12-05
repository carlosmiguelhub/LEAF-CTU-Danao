import { describe, expect, it } from "vitest";
import {
  type Form,
  classResult,
  collegeReport,
  instructorResult,
  itemMeans,
  itemMeansFromTotals,
  partSums,
  resultFromTotals,
} from "./aggregate";
import { showMean } from "./scoring";

/** A complete form: score per part (I, II, III), optionally overriding single items. */
const form = (i: number, ii: number, iii: number, overrides: Record<number, number> = {}): Form => {
  const f: Form = {};
  for (let n = 1; n <= 30; n++) f[n] = n <= 10 ? i : n <= 20 ? ii : iii;
  return { ...f, ...overrides };
};
const times = (n: number, f: Form) => Array.from({ length: n }, () => ({ ...f }));

describe("partSums", () => {
  it("adds each part's scores over all forms", () => {
    expect(partSums([form(5, 4, 3), form(3, 4, 5)])).toEqual([
      { part: 1, sum: 80, answers: 20 },
      { part: 2, sum: 80, answers: 20 },
      { part: 3, sum: 80, answers: 20 },
    ]);
  });

  it("rejects an incomplete form instead of counting it", () => {
    const bad = form(5, 5, 5);
    delete bad[30];
    expect(() => partSums([form(5, 5, 5), bad])).toThrow(/item 30/);
  });
});

describe("classResult", () => {
  it("scores all 5s as 5.00 O on every part", () => {
    const r = classResult(times(12, form(5, 5, 5)));
    expect(r.forms).toBe(12);
    expect(r.parts.map((p) => [p.title, showMean(p.mean), p.vd])).toEqual([
      ["Management", "5.00", "O"],
      ["Performance", "5.00", "O"],
      ["Personality", "5.00", "O"],
    ]);
    expect([showMean(r.overall.mean), r.overall.vd, r.flagged]).toEqual(["5.00", "O", false]);
  });

  it("scores all 1s as 1.00 U, flagged", () => {
    const r = classResult(times(3, form(1, 1, 1)));
    expect([showMean(r.overall.mean), r.overall.vd, r.flagged]).toEqual(["1.00", "U", true]);
  });

  it("reproduces the SPEC worked example: 4.84 O, 4.30 O, 3.33 S, overall 4.16 VS, not flagged", () => {
    // 40 forms. Part I: 36 forms of all 5s (50 each) + 4 forms scoring 34 = 1,800 + 136 = 1,936.
    const forms: Form[] = [];
    for (let k = 0; k < 40; k++) {
      const f = form(5, 4, 3);
      if (k >= 36) for (let n = 1; n <= 10; n++) f[n] = n <= 6 ? 3 : 4; // 18 + 16 = 34
      // Part II: 1,720 = 40 x 43 -> each form 3 items of 5 and 7 of 4.
      for (let n = 11; n <= 13; n++) f[n] = 5;
      // Part III: 1,330 = 40 x 33.25 -> 30 forms of 33 (3 items of 4) and 10 forms of 34 (4 items of 4).
      for (let n = 21; n < 21 + (k < 30 ? 3 : 4); n++) f[n] = 4;
      forms.push(f);
    }
    expect(partSums(forms).map((s) => s.sum)).toEqual([1936, 1720, 1330]);
    const r = classResult(forms);
    expect(r.parts.map((p) => [showMean(p.mean), p.vd])).toEqual([
      ["4.84", "O"],
      ["4.30", "O"],
      ["3.33", "S"],
    ]);
    expect([showMean(r.overall.mean), r.overall.vd, r.flagged]).toEqual(["4.16", "VS", false]);
  });

  it("refuses a class with no forms", () => {
    expect(() => classResult([])).toThrow();
  });
});

describe("instructorResult", () => {
  it("pools every form across the instructor's classes (not an average of class means)", () => {
    const small = { classId: 1, label: "IT 314 · BSIT 3A Day", forms: times(2, form(5, 5, 5)) };
    const big = { classId: 2, label: "IT 315 · BSIT 3B Day", forms: times(8, form(3, 3, 3)) };
    const r = instructorResult([small, big]);
    expect(r.forms).toBe(10);
    // Pooled: (2x5 + 8x3) / 10 = 3.40 per part. Averaging the two class means would give 4.00.
    expect(r.parts.map((p) => showMean(p.mean))).toEqual(["3.40", "3.40", "3.40"]);
    expect([showMean(r.overall.mean), r.overall.vd, r.flagged]).toEqual(["3.40", "VS", false]);
    expect(r.classes.map((c) => [c.label, c.forms, showMean(c.overall.mean)])).toEqual([
      ["IT 314 · BSIT 3A Day", 2, "5.00"],
      ["IT 315 · BSIT 3B Day", 8, "3.00"],
    ]);
  });

  it("skips classes with no forms in the breakdown but still needs at least one form overall", () => {
    const r = instructorResult([
      { classId: 1, label: "A", forms: times(1, form(4, 4, 4)) },
      { classId: 2, label: "B", forms: [] },
    ]);
    expect(r.classes.map((c) => c.label)).toEqual(["A"]);
    expect(() => instructorResult([{ classId: 2, label: "B", forms: [] }])).toThrow();
  });
});

describe("itemMeans", () => {
  it("gives each of the 30 items its own mean, half up", () => {
    const forms = [form(5, 5, 5, { 7: 1 }), form(5, 5, 5, { 7: 2 })]; // item 7: 1.50
    const means = itemMeans(forms);
    expect(means).toHaveLength(30);
    expect(means.find((m) => m.no === 7)).toMatchObject({ mean: 150, vd: "U", part: 1 });
    expect(means.find((m) => m.no === 8)).toMatchObject({ mean: 500, vd: "O" });
  });
});

describe("collegeReport", () => {
  it("lists instructors alphabetically by report name, numbered, leaving out anyone with no forms", () => {
    const rows = collegeReport([
      {
        instructorId: 3,
        name: { last_name: "Santos", first_name: "Maria", middle_initial: "B" },
        classes: [{ classId: 1, label: "x", forms: times(2, form(4, 4, 4)) }],
      },
      {
        instructorId: 1,
        name: { last_name: "Abad", first_name: "Jose", middle_initial: null },
        classes: [{ classId: 2, label: "y", forms: times(3, form(2, 3, 3)) }],
      },
      {
        instructorId: 2,
        name: { last_name: "Cruz", first_name: "Ana", middle_initial: null },
        classes: [{ classId: 3, label: "z", forms: [] }],
      },
    ]);
    expect(rows.map((r) => [r.no, r.name, showMean(r.overall.mean), r.overall.vd, r.flagged, r.forms])).toEqual([
      [1, "ABAD, JOSE", "2.67", "S", true, 3],
      [2, "SANTOS, MARIA B.", "4.00", "VS", false, 2],
    ]);
  });
});

describe("resultFromTotals", () => {
  const totalsOf = (forms: Form[]) =>
    partSums(forms).map((p) => ({ part: p.part, forms: forms.length, sum: p.sum, answers: p.answers }));

  it("gives the same result as the forms themselves", () => {
    const cases: Form[][] = [
      [form(5, 4, 3), form(3, 4, 5), form(4, 4, 4, { 7: 1, 22: 2 })],
      times(7, form(3, 3, 2)),
      [form(5, 5, 5, { 1: 4 }), form(4, 3, 3)],
    ];
    for (const forms of cases) expect(resultFromTotals(totalsOf(forms))).toEqual(classResult(forms));
  });

  it("refuses totals that can't come from complete forms", () => {
    const t = totalsOf([form(5, 5, 5)]);
    expect(() => resultFromTotals(t.slice(0, 2))).toThrow(/every part/);
    expect(() => resultFromTotals([{ ...t[0]!, answers: 9 }, t[1]!, t[2]!])).toThrow(/part 1/);
    expect(() => resultFromTotals(t.map((p) => ({ ...p, forms: 0, answers: 0, sum: 0 })))).toThrow(/no counted/);
  });
});

describe("itemMeansFromTotals", () => {
  const totalsOf = (forms: Form[]) =>
    Array.from({ length: 30 }, (_, i) => ({
      no: i + 1,
      forms: forms.length,
      sum: forms.reduce((n, f) => n + f[i + 1]!, 0),
    }));

  it("gives the same item means as the forms themselves", () => {
    const cases: Form[][] = [
      [form(5, 4, 3), form(3, 4, 5), form(4, 4, 4, { 7: 1, 22: 2 })],
      times(7, form(3, 3, 2, { 30: 5 })),
      [form(5, 5, 5, { 1: 4 }), form(4, 3, 3), form(2, 2, 2), form(1, 5, 1, { 12: 4 })],
    ];
    for (const forms of cases) expect(itemMeansFromTotals(totalsOf(forms))).toEqual(itemMeans(forms));
  });

  it("is empty with no forms and refuses a missing item", () => {
    expect(itemMeansFromTotals([])).toEqual([]);
    expect(() => itemMeansFromTotals(totalsOf([form(5, 5, 5)]).slice(1))).toThrow(/item 1/);
  });
});
