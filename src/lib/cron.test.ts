import { describe, expect, it } from "vitest";
import { cronAuthorized } from "./cron";

describe("cronAuthorized", () => {
  const secret = "a-long-enough-cron-secret";
  it("needs the exact bearer secret", () => {
    expect(cronAuthorized(`Bearer ${secret}`, secret)).toBe(true);
    expect(cronAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
    expect(cronAuthorized(secret, secret)).toBe(false);
    expect(cronAuthorized(null, secret)).toBe(false);
  });
  it("refuses everything while the secret is missing, short or a placeholder", () => {
    expect(cronAuthorized("Bearer ", undefined)).toBe(false);
    expect(cronAuthorized("Bearer short", "short")).toBe(false);
    expect(cronAuthorized("Bearer placeholder-change-me", "placeholder-change-me")).toBe(false);
  });
});
