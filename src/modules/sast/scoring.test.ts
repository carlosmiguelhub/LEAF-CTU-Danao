import { describe, expect, it } from "vitest";
import { isFlagged, overallMean, partMean, reportName, showMean, validateForm, verbal } from "./scoring";

describe("part mean (hundredths, rounded half up)", () => {
  it("divides the part's scores by its answers", () => {
    // 40 forms x 10 items = 400 answers.
    expect(partMean({ sum: 1936, answers: 400 })).toBe(484); // 4.84 exactly
    expect(partMean({ sum: 1938, answers: 400 })).toBe(485); // 4.845 -> 4.85, never 4.84
    expect(partMean({ sum: 1937, answers: 400 })).toBe(484); // 4.8425 -> 4.84
    expect(partMean({ sum: 1330, answers: 400 })).toBe(333); // 3.325 -> 3.33
  });

  it("rounds 4.195 up to 4.20 (O), where floating point would give 4.19", () => {
    expect(partMean({ sum: 1678, answers: 400 })).toBe(420);
    expect(verbal(partMean({ sum: 1678, answers: 400 }))).toBe("O");
  });

  it("gives 5.00 for all 5s and 1.00 for all 1s", () => {
    expect(partMean({ sum: 2000, answers: 400 })).toBe(500);
    expect(partMean({ sum: 400, answers: 400 })).toBe(100);
  });

  it("refuses no answers or non-integers", () => {
    expect(() => partMean({ sum: 0, answers: 0 })).toThrow();
    expect(() => partMean({ sum: 10.5, answers: 3 })).toThrow();
  });
});

describe("overall mean (average of the shown part means, rounded UP)", () => {
  it("rounds any remainder up, as the SAO's Excel report does", () => {
    expect(overallMean([470, 471, 470])).toBe(471); // 4.7033 -> 4.71
    expect(overallMean([484, 430, 333])).toBe(416); // 4.1567 -> 4.16 (SPEC worked example)
  });

  it("leaves an exact average alone", () => {
    expect(overallMean([463, 464, 465])).toBe(464);
    expect(overallMean([500, 500, 500])).toBe(500);
    expect(overallMean([100, 100, 100])).toBe(100);
  });

  it("lifts 3.3967 to 3.40 (VS), so the instructor is not flagged", () => {
    const m = overallMean([340, 340, 339]);
    expect(m).toBe(340);
    expect(verbal(m)).toBe("VS");
    expect(isFlagged(m)).toBe(false);
  });

  it("needs exactly three parts", () => {
    expect(() => overallMean([400, 400])).toThrow();
  });
});

describe("verbal description", () => {
  it.each([
    [500, "O"],
    [420, "O"],
    [419, "VS"],
    [340, "VS"],
    [339, "S"],
    [260, "S"],
    [259, "F"],
    [180, "F"],
    [179, "U"],
    [100, "U"],
  ] as const)("%i hundredths reads %s", (mean, vd) => {
    expect(verbal(mean)).toBe(vd);
  });

  it("flags S and lower only", () => {
    expect(isFlagged(340)).toBe(false);
    expect(isFlagged(339)).toBe(true);
    expect(isFlagged(180)).toBe(true);
    expect(isFlagged(100)).toBe(true);
  });

  it("refuses a mean outside 1.00-5.00", () => {
    expect(() => verbal(99)).toThrow();
    expect(() => verbal(501)).toThrow();
  });
});

describe("validateForm", () => {
  const full = () => Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, 4])) as Record<number, number>;

  it("accepts 30 answers of 1-5", () => {
    expect(() => validateForm(full())).not.toThrow();
  });

  it("rejects one missing answer", () => {
    const f = full();
    delete f[17];
    expect(() => validateForm(f)).toThrow(/item 17/);
  });

  it("rejects scores outside 1-5, fractions, and extra items", () => {
    expect(() => validateForm({ ...full(), 3: 6 })).toThrow(/item 3/);
    expect(() => validateForm({ ...full(), 3: 0 })).toThrow(/item 3/);
    expect(() => validateForm({ ...full(), 3: 4.5 })).toThrow(/item 3/);
    expect(() => validateForm({ ...full(), 31: 5 })).toThrow(/item 31/);
  });
});

describe("display helpers", () => {
  it("shows hundredths with two decimals", () => {
    expect(showMean(416)).toBe("4.16");
    expect(showMean(500)).toBe("5.00");
    expect(showMean(340)).toBe("3.40");
  });

  it("names instructors as the SAO's report does", () => {
    expect(reportName({ last_name: "Dela Cruz", first_name: "Juan", middle_initial: "A" })).toBe("DELA CRUZ, JUAN A.");
    expect(reportName({ last_name: "Santos", first_name: "Maria", middle_initial: "B." })).toBe("SANTOS, MARIA B.");
    expect(reportName({ last_name: "Reyes", first_name: "Ana", middle_initial: null })).toBe("REYES, ANA");
  });
});
