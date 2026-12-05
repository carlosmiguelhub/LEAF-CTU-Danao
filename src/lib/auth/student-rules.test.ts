import { describe, expect, it } from "vitest";
import {
  birthdateSchema,
  ipLimit,
  needsCaptcha,
  newPasswordSchema,
  sameLastName,
  sectionHint,
  signInSchema,
} from "./student-rules";

describe("student sign-in rules", () => {
  it("reads Student IDs with or without a dash", () => {
    expect(signInSchema.parse({ student_id: " 12-34567 ", password: "x" }).student_id).toBe("1234567");
    expect(signInSchema.safeParse({ student_id: "123456", password: "x" }).success).toBe(false);
    expect(signInSchema.safeParse({ student_id: "1234567", password: "" }).success).toBe(false);
  });

  it("turns the dropdowns into a real date", () => {
    expect(birthdateSchema.parse({ month: "3", day: "14", year: "2005" })).toBe("2005-03-14");
    expect(birthdateSchema.safeParse({ month: "2", day: "30", year: "2005" }).error?.issues[0]?.message).toMatch(
      /doesn't exist/,
    );
    expect(birthdateSchema.safeParse({ month: "", day: "1", year: "2005" }).error?.issues[0]?.message).toMatch(
      /Choose/,
    );
    expect(birthdateSchema.parse({ month: "2", day: "29", year: "2004" })).toBe("2004-02-29");
  });

  it("matches last names regardless of case and spacing", () => {
    expect(sameLastName("  dela  cruz ", "Dela Cruz")).toBe(true);
    expect(sameLastName("Delacruz", "Dela Cruz")).toBe(false);
  });

  it("needs 8+ characters with letters, not the Student ID, typed twice", () => {
    const rule = newPasswordSchema("1234567");
    const msg = (password: string, confirm = password) =>
      rule.safeParse({ password, confirm }).error?.issues[0]?.message;
    expect(msg("mahal kita 2026")).toBeUndefined();
    expect(msg("short1")).toMatch(/8 characters/);
    expect(msg("12345678901")).toMatch(/letters/);
    expect(msg("abc1234567")).toMatch(/Student ID/);
    expect(msg("abc12-34567")).toMatch(/Student ID/);
    expect(msg("goodpassword", "goodpassw0rd")).toMatch(/don't match/);
  });

  it("asks for Turnstile only when it is configured and tries pile up", () => {
    expect(needsCaptcha(false, 10, 100)).toBe(false);
    expect(needsCaptcha(true, 2, 19)).toBe(false);
    expect(needsCaptcha(true, 3, 0)).toBe(true);
    expect(needsCaptcha(true, 0, 20)).toBe(true);
    expect(ipLimit(true)).toBe(300);
    expect(ipLimit(false)).toBe(100);
  });

  it("only shows a section hint that looks like a section", () => {
    expect(sectionHint("BSIT 3A Day")).toBe("BSIT 3A Day");
    expect(sectionHint("BIT-ELX 2B")).toBe("BIT-ELX 2B");
    expect(sectionHint("<script>")).toBeNull();
    expect(sectionHint(undefined)).toBeNull();
  });
});
