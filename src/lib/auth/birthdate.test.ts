import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { birthdateMatches, hashBirthdate, readPepper } from "./birthdate";

const PEPPER = "p".repeat(32);

describe("birthdate hashing", () => {
  it("is HMAC-SHA256 of the ISO date, never the date itself", () => {
    const h = hashBirthdate("2005-03-14", PEPPER);
    expect(h).toBe(createHmac("sha256", PEPPER).update("2005-03-14").digest("hex"));
    expect(h).not.toContain("2005");
    expect(hashBirthdate("2005-03-14", "q".repeat(32))).not.toBe(h);
  });

  it("matches only the same date", () => {
    const h = hashBirthdate("2005-03-14", PEPPER);
    expect(birthdateMatches("2005-03-14", h, PEPPER)).toBe(true);
    expect(birthdateMatches("2005-03-15", h, PEPPER)).toBe(false);
    expect(birthdateMatches("2005-03-14", null, PEPPER)).toBe(false);
    expect(birthdateMatches("03/14/2005", h, PEPPER)).toBe(false);
  });

  it("refuses a short pepper and treats the placeholder as not configured", () => {
    expect(() => hashBirthdate("2005-03-14", "short")).toThrow(/32 characters/);
    expect(readPepper({ BIRTHDATE_PEPPER: "placeholder-change-me" })).toBeNull();
    expect(readPepper({ BIRTHDATE_PEPPER: PEPPER })).toBe(PEPPER);
  });
});
