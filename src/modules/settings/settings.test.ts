import { describe, expect, it } from "vitest";
import { tempPassword } from "@/lib/auth/temp-password";
import {
  addAdminSchema,
  changePasswordSchema,
  profileSchema,
  readSettingsParams,
  settingsHref,
  signInMethodSchema,
} from "./forms";

describe("settings forms", () => {
  it("adds an SAO with a lower-cased email; the title is optional", () => {
    expect(addAdminSchema.parse({ email: " Maria@CTU.edu.ph ", display_name: " Maria Santos ", title: "" })).toEqual({
      email: "maria@ctu.edu.ph",
      display_name: "Maria Santos",
      title: null,
    });
    const bad = addAdminSchema.safeParse({ email: "maria", display_name: "M", title: "x".repeat(61) });
    expect(bad.error?.issues.map((i) => i.path[0])).toEqual(["email", "display_name", "title"]);
    expect(profileSchema.parse({ display_name: "Jo Cruz", title: "SAST Focal Person" }).title).toBe(
      "SAST Focal Person",
    );
  });

  it("needs the current password and a new one of 12+ that differs", () => {
    const ok = { current: "old password 1", password: "a brand new pass", confirm: "a brand new pass" };
    expect(changePasswordSchema.safeParse(ok).success).toBe(true);
    const short = changePasswordSchema.safeParse({ ...ok, password: "short", confirm: "short" });
    expect(short.error?.issues[0]?.message).toMatch(/12 characters/);
    expect(changePasswordSchema.safeParse({ ...ok, confirm: "other" }).error?.issues[0]?.path).toEqual(["confirm"]);
    const same = changePasswordSchema.safeParse({ ...ok, current: ok.password });
    expect(same.error?.issues[0]?.path).toEqual(["password"]);
  });

  it("knows the two sign-in methods", () => {
    expect(signInMethodSchema.safeParse({ method: "last_name" }).success).toBe(true);
    expect(signInMethodSchema.safeParse({ method: "email" }).success).toBe(false);
  });

  it("makes readable temporary passwords over the minimum", () => {
    const p = tempPassword();
    expect(p).toMatch(/^[A-HJ-NP-Za-km-z2-9]{4}(-[A-HJ-NP-Za-km-z2-9]{4}){3}$/);
    expect(p).not.toMatch(/[01OIl]/);
    expect(new Set(Array.from({ length: 20 }, tempPassword)).size).toBe(20);
  });

  it("keeps the page state in the URL", () => {
    const p = readSettingsParams({ tab: "audit", area: "period", page: "2", edit: "nope" });
    expect(p).toEqual({ tab: "audit", edit: null, area: "period", page: 2 });
    expect(settingsHref(p, { page: 3 })).toBe("/admin/settings?tab=audit&area=period&page=3");
    expect(settingsHref(p, { tab: "accounts" })).toBe("/admin/settings");
    const id = "0b5f2a4c-1d2e-4f3a-9b8c-7d6e5f4a3b2c";
    expect(readSettingsParams({ edit: id }).edit).toBe(id);
  });
});
