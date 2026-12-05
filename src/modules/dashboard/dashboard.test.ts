import { describe, expect, it } from "vitest";
import { areaPatterns, describeAction, describeActor } from "@/modules/audit/describe";
import { nextStep } from "./next-step";

describe("dashboard next step", () => {
  it("follows the semester: import, create, open, monitor, results", () => {
    expect(nextStep({ period: null, classesThisSemester: 0 })).toBe("import");
    expect(nextStep({ period: null, classesThisSemester: 40 })).toBe("create_period");
    expect(nextStep({ period: "draft", classesThisSemester: 40 })).toBe("open_period");
    expect(nextStep({ period: "open", classesThisSemester: 40 })).toBeNull();
    expect(nextStep({ period: "closed", classesThisSemester: 40 })).toBe("results");
  });
});

describe("audit wording", () => {
  it("names actions and actors, never a student", () => {
    expect(describeAction("period.open")).toBe("opened an evaluation period");
    expect(describeAction("something.new")).toBe("something.new");
    const admins = new Map([["u1", "Maria Santos"]]);
    expect(describeActor("u1", admins)).toBe("Maria Santos");
    expect(describeActor("student:42", admins)).toBe("A student");
    expect(describeActor("system", admins)).toBe("LEAF (scheduled)");
    expect(describeActor("u2", admins)).toBe("Former SAO account");
  });

  it("filters by area", () => {
    expect(areaPatterns("period")).toEqual(["period.%"]);
    expect(areaPatterns("records")).toContain("response.%");
  });

  it("has words for every action the code logs", async () => {
    const { execSync } = await import("node:child_process");
    const found = execSync(
      `git grep --untracked -hoE "(audit|auditSystem)\\([^,]+, ['\\"][a-z_]+\\.[a-z_0-9]+['\\"]" -- src supabase scripts`,
      { encoding: "utf8" },
    )
      .split("\n")
      .map((l) => /['"]([a-z_]+\.[a-z_0-9]+)['"]/.exec(l)?.[1])
      .filter((a): a is string => !!a);
    expect(found.length).toBeGreaterThan(10);
    for (const a of found) expect(describeAction(a), a).not.toBe(a);
  });
});
