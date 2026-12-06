import { describe, expect, it } from "vitest";
import { NAV_COOKIE, navCollapsedFrom, navCookie } from "./nav-state";

describe("SAO sidebar collapse cookie", () => {
  it("is collapsed only when the cookie says so", () => {
    expect(navCollapsedFrom("collapsed")).toBe(true);
    for (const v of [undefined, null, "", "expanded", "COLLAPSED", "1"]) expect(navCollapsedFrom(v)).toBe(false);
  });

  it("is remembered for a year on the SAO side only, and expanding clears it", () => {
    expect(navCookie(true)).toBe(`${NAV_COOKIE}=collapsed; Path=/admin; Max-Age=31536000; SameSite=Lax`);
    expect(navCookie(false)).toBe(`${NAV_COOKIE}=; Path=/admin; Max-Age=0; SameSite=Lax`);
  });
});
