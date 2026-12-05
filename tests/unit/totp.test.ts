import { describe, expect, it } from "vitest";
import { base32Decode, totp } from "../e2e/support/totp";

// RFC 6238 Appendix B, SHA-1 key "12345678901234567890".
const KEY = Buffer.from("12345678901234567890", "ascii");

describe("test TOTP helper", () => {
  it("matches the RFC 6238 vectors", () => {
    expect(totp(KEY, 59_000, 8)).toBe("94287082");
    expect(totp(KEY, 1_111_111_109_000, 8)).toBe("07081804");
    expect(totp(KEY, 1_234_567_890_000, 8)).toBe("89005924");
    expect(totp(KEY, 20_000_000_000_000, 8)).toBe("65353130");
  });

  it("decodes a base32 setup key, spaces and case ignored", () => {
    // base32("12345678901234567890")
    expect(base32Decode("gezd gnbv gy3t qojq gezd gnbv gy3t qojq")).toEqual(KEY);
  });
});
