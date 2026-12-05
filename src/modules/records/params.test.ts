import { describe, expect, it } from "vitest";
import { drawerTarget, readParams, recordsHref, safeBack, withoutEdit } from "./params";

describe("records URL state", () => {
  it("reads params defensively", () => {
    expect(readParams({})).toEqual({ tab: "instructors", q: "", college: null, semester: null, page: 1, edit: null });
    expect(readParams({ tab: "students", q: "  cruz ", college: "2", page: "3", edit: "12" })).toMatchObject({
      tab: "students",
      q: "cruz",
      college: 2,
      page: 3,
      edit: "12",
    });
    expect(readParams({ tab: "admins", college: "-1", edit: "12;drop" })).toMatchObject({
      tab: "instructors",
      college: null,
      edit: null,
    });
    expect(readParams({ tab: "colleges", edit: "program:new" }).edit).toBe("program:new");
  });

  it("builds hrefs, going back to page 1 when the search changes", () => {
    const p = readParams({ tab: "students", q: "cruz", page: "4" });
    expect(recordsHref(p)).toBe("/admin/records?tab=students&q=cruz&page=4");
    expect(recordsHref(p, { q: "tan" })).toBe("/admin/records?tab=students&q=tan");
    expect(recordsHref(p, { edit: "9" })).toBe("/admin/records?tab=students&q=cruz&page=4&edit=9");
    expect(recordsHref(p, { tab: "subjects" })).toBe("/admin/records?tab=subjects");
  });

  it("only ever sends the SAO back to Records", () => {
    expect(safeBack("/admin/records?tab=students&page=2")).toBe("/admin/records?tab=students&page=2");
    expect(safeBack("https://evil.example/admin/records")).toBe("/admin/records");
    expect(safeBack("//evil.example")).toBe("/admin/records");
    expect(safeBack("/admin/records/../settings")).toBe("/admin/records");
    expect(withoutEdit("/admin/records?tab=students&edit=9")).toBe("/admin/records?tab=students");
  });

  it("tells each drawer whether it is open, and for which record", () => {
    expect(drawerTarget(null)).toBeNull();
    expect(drawerTarget("new")).toBe("new");
    expect(drawerTarget("12")).toBe(12);
    expect(drawerTarget("program:7")).toBeNull();
    expect(drawerTarget("program:7", "program:")).toBe(7);
    expect(drawerTarget("program:new", "program:")).toBe("new");
    expect(drawerTarget("college:3", "program:")).toBeNull();
  });
});
