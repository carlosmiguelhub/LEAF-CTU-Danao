import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ITEMS, ITEM_COUNT, PARTS, SCALE, partOf } from "./instrument";

describe("SAST instrument", () => {
  it("has 30 items in 3 parts of 10: Management, Performance, Personality", () => {
    expect(ITEM_COUNT).toBe(30);
    expect(PARTS.map((p) => [p.roman, p.title, p.items.length])).toEqual([
      ["I", "Management", 10],
      ["II", "Performance", 10],
      ["III", "Personality", 10],
    ]);
    expect(ITEMS.map((i) => i.no)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect([
      partOf(1).roman,
      partOf(10).roman,
      partOf(11).roman,
      partOf(20).roman,
      partOf(21).roman,
      partOf(30).roman,
    ]).toEqual(["I", "I", "II", "II", "III", "III"]);
  });

  it("refuses an item number outside 1-30", () => {
    expect(() => partOf(0)).toThrow();
    expect(() => partOf(31)).toThrow();
  });

  it("uses the 5..1 scale with phone labels of 9 characters or fewer", () => {
    expect(SCALE.map((s) => [s.value, s.code, s.label])).toEqual([
      [5, "O", "Outstanding"],
      [4, "VS", "Very Satisfactory"],
      [3, "S", "Satisfactory"],
      [2, "F", "Fair"],
      [1, "U", "Unsatisfactory"],
    ]);
    for (const s of SCALE) expect(s.short.length).toBeLessThanOrEqual(9);
  });

  it("matches the questionnaire_items rows seeded by the migration, word for word", () => {
    const sql = readFileSync(join(__dirname, "../../../supabase/migrations/20261205000002_evaluation.sql"), "utf8");
    const rows = [...sql.matchAll(/\((\d+),\s+(\d),\s+'(\w+)',\s+'((?:[^']|'')*)'\)/g)].map((m) => ({
      no: Number(m[1]),
      part: Number(m[2]),
      title: m[3],
      text: m[4]!.replaceAll("''", "'"),
    }));
    expect(rows).toEqual(
      ITEMS.map((i) => ({ no: i.no, part: partOf(i.no).no, title: partOf(i.no).title, text: i.text })),
    );
  });
});
