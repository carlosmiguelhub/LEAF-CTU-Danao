import { describe, expect, it } from "vitest";
import { burnPasswordCheck, hashPassword, verifyPassword } from "./password";

describe("student passwords", () => {
  it("hashes with a fresh salt and verifies", async () => {
    const a = await hashPassword("tama ang password 1");
    const b = await hashPassword("tama ang password 1");
    expect(a).toMatch(/^scrypt\$32768\$8\$1\$[\w-]{22}\$[\w-]{43}$/);
    expect(a).not.toBe(b);
    expect(await verifyPassword("tama ang password 1", a)).toBe(true);
    expect(await verifyPassword("tama ang password 2", a)).toBe(false);
  });

  it("rejects anything that isn't one of our hashes", async () => {
    expect(await verifyPassword("x", null)).toBe(false);
    expect(await verifyPassword("x", "plain")).toBe(false);
    expect(await verifyPassword("x", "scrypt$99999999$8$1$AAAA$BBBB")).toBe(false);
    expect(await burnPasswordCheck("x")).toBe(false);
  });
});
