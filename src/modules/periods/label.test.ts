import { describe, expect, it } from "vitest";
import { type PeriodSummary, pickActivePeriod, reportSemesterLabel, semesterLabel } from "./label";

describe("semesterLabel", () => {
  it("names the term and school year", () => {
    expect(semesterLabel("1st", "2026-2027")).toBe("First Semester, SY 2026-2027");
    expect(semesterLabel("2nd", "2026-2027")).toBe("Second Semester, SY 2026-2027");
    expect(semesterLabel("summer", "2026-2027")).toBe("Summer, SY 2026-2027");
  });

  it("writes it the SAO's way on printed reports", () => {
    expect(reportSemesterLabel("1st", "2025-2026")).toBe("2025-2026 (1st Semester)");
    expect(reportSemesterLabel("2nd", "2025-2026")).toBe("2025-2026 (2nd Semester)");
    expect(reportSemesterLabel("summer", "2025-2026")).toBe("2025-2026 (Summer)");
  });
});

describe("pickActivePeriod", () => {
  const p = (status: PeriodSummary["status"], isCurrent: boolean, term: PeriodSummary["term"] = "1st") => ({
    status,
    isCurrent,
    term,
    academicYear: "2026-2027",
  });

  it("prefers the open period, even from another semester", () => {
    expect(pickActivePeriod([p("draft", true), p("open", false, "summer")])?.term).toBe("summer");
  });

  it("falls back to the current semester's period, never a cancelled one", () => {
    expect(pickActivePeriod([p("closed", false, "2nd"), p("draft", true)])?.status).toBe("draft");
    expect(pickActivePeriod([p("cancelled", true)])).toBeNull();
    expect(pickActivePeriod([])).toBeNull();
  });
});
