import { describe, expect, it } from "vitest";
import { PROBLEM_CATEGORIES, categoryLabel, safePage } from "./rules";

describe("problem reports", () => {
  it("keeps only LEAF paths as the page a report came from", () => {
    expect(safePage("/rate/12")).toBe("/rate/12");
    expect(safePage("/login?s=BSIT%203A%20Day")).toBe("/login?s=BSIT%203A%20Day");
    expect(safePage("https://evil.example")).toBe("/");
    expect(safePage("//evil.example")).toBe("/");
    expect(safePage("/forms<script>")).toBe("/");
    expect(safePage("/report")).toBe("/");
    expect(safePage(undefined)).toBe("/");
    expect(safePage("/" + "a".repeat(300))).toHaveLength(200);
  });

  it("labels categories, and the migration allows exactly these keys", async () => {
    expect(categoryLabel("progress")).toBe("My progress isn't updating");
    expect(categoryLabel(null)).toBe("Not given");
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync("supabase/migrations/20261206000010_sao_pages.sql", "utf8");
    const allowed = /category in \(([^)]*)\)/
      .exec(sql)![1]!
      .match(/'(\w+)'/g)!
      .map((s) => s.slice(1, -1));
    expect(allowed.sort()).toEqual(PROBLEM_CATEGORIES.map((c) => c.key).sort());
  });
});

describe("problem form", () => {
  it("needs a category and a message; the Student ID is optional", async () => {
    const { problemSchema } = await import("./rules");
    expect(problemSchema.safeParse({ category: "app", message: "  Offline save stuck  " }).data).toEqual({
      category: "app",
      message: "Offline save stuck",
    });
    expect(problemSchema.safeParse({ category: "app", message: "x", student_id: "" }).success).toBe(true);
    const bad = problemSchema.safeParse({ category: "hack", message: " ", student_id: "12" });
    expect(bad.error?.issues.map((i) => i.path[0])).toEqual(["category", "message", "student_id"]);
    expect(problemSchema.safeParse({ category: "other", message: "a".repeat(1001) }).success).toBe(false);
  });
});

describe("problem reports URL", () => {
  it("reads and writes the list state", async () => {
    const { problemsHref, readProblemParams } = await import("./rules");
    const p = readProblemParams({ show: "all", q: "IT 314", page: "3", view: "x" });
    expect(p).toEqual({ show: "all", q: "IT 314", page: 3, view: null });
    expect(problemsHref(p, { view: 9 })).toBe("/admin/problem-reports?show=all&q=IT+314&page=3&view=9");
    expect(problemsHref(p, { show: "new" })).toBe("/admin/problem-reports?q=IT+314");
    expect(readProblemParams({}).show).toBe("new");
  });
});
