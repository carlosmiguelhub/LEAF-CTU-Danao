import { describe, expect, it } from "vitest";
import { THEME_SCRIPT, readThemeChoice, themeCookie, themeFromCookies } from "./theme";

describe("theme choice", () => {
  it("accepts only light or dark; anything else is System", () => {
    expect(readThemeChoice("light")).toBe("light");
    expect(readThemeChoice("dark")).toBe("dark");
    for (const v of [undefined, null, "", "Dark", "purple", "system"]) expect(readThemeChoice(v)).toBe("system");
  });

  it("finds the cookie among others", () => {
    expect(themeFromCookies("")).toBe("system");
    expect(themeFromCookies("leaf-theme=dark")).toBe("dark");
    expect(themeFromCookies("a=1; leaf-theme=light; b=2")).toBe("light");
    expect(themeFromCookies("not-leaf-theme=dark")).toBe("system");
  });

  it("saves light or dark for a year, and System clears it", () => {
    expect(themeCookie("dark")).toBe("leaf-theme=dark; Path=/; Max-Age=31536000; SameSite=Lax");
    expect(themeCookie("system")).toContain("Max-Age=0");
  });

  it("the head script sets only light or dark on <html>", () => {
    const run = (cookie: string) => {
      const html = { dataset: {} as Record<string, string> };
      new Function("document", THEME_SCRIPT)({ cookie, documentElement: html });
      return html.dataset.theme;
    };
    expect(run("leaf-theme=dark")).toBe("dark");
    expect(run("x=1; leaf-theme=light")).toBe("light");
    expect(run("leaf-theme=purple")).toBeUndefined();
    expect(run("leaf-theme=darker")).toBeUndefined();
    expect(run("")).toBeUndefined();
  });
});
