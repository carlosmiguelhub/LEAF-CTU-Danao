import { describe, expect, it } from "vitest";
import { editPeriodForm, manilaDay, manilaDayEnd, manilaDayStart, newPeriodForm, schoolYearOf } from "./forms";

const base = { term: "1st", academic_year: "2026-2027", colleges: ["1", "2", "2"], opens: "", closes: "" };

describe("period forms", () => {
  it("accepts a period with colleges and optional dates", () => {
    expect(newPeriodForm.parse(base)).toEqual({ ...base, colleges: [1, 2], opens: null, closes: null });
    expect(newPeriodForm.parse({ ...base, opens: "2026-08-10", closes: "12/18/2026" })).toMatchObject({
      opens: "2026-08-10",
      closes: "2026-12-18",
    });
  });

  it("refuses bad school years, no colleges and dates out of order", () => {
    const issues = (v: object) => newPeriodForm.safeParse({ ...base, ...v }).error?.issues.map((i) => i.path[0]);
    expect(issues({ academic_year: "2026-2028" })).toEqual(["academic_year"]);
    expect(issues({ academic_year: "26-27" })).toEqual(["academic_year"]);
    expect(issues({ term: "3rd" })).toEqual(["term"]);
    expect(issues({ colleges: [] })).toEqual(["colleges"]);
    expect(issues({ opens: "2026-12-18", closes: "2026-08-10" })).toEqual(["closes"]);
    expect(issues({ closes: "2026-02-30" })).toEqual(["closes"]);
    // Same day is fine: it runs from 00:00 to 23:59:59.
    expect(editPeriodForm.safeParse({ colleges: ["1"], opens: "2026-08-10", closes: "2026-08-10" }).success).toBe(true);
  });

  it("turns Manila calendar days into timestamps and back", () => {
    expect(manilaDayStart("2026-08-10")).toBe("2026-08-09T16:00:00.000Z");
    expect(manilaDayEnd("2026-12-18")).toBe("2026-12-18T15:59:59.000Z");
    expect(manilaDayStart(null)).toBeNull();
    expect(manilaDay("2026-12-18T15:59:59.000Z")).toBe("2026-12-18");
    expect(manilaDay("2026-08-09T16:00:00.000Z")).toBe("2026-08-10");
    expect(manilaDay(null)).toBe("");
  });

  it("knows the school year of a date (June starts a new one)", () => {
    expect(schoolYearOf(new Date("2026-12-05T12:00:00Z"))).toBe("2026-2027");
    expect(schoolYearOf(new Date("2027-03-01T12:00:00Z"))).toBe("2026-2027");
    expect(schoolYearOf(new Date("2027-05-31T16:30:00Z"))).toBe("2027-2028"); // June 1 in Manila
  });
});
