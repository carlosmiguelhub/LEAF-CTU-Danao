import { describe, expect, it } from "vitest";
import { dbMessage } from "./errors";

describe("dbMessage", () => {
  const what = { duplicate: "Already there.", inUse: "Still used." };

  it("maps the errors a hand edit can hit", () => {
    expect(dbMessage({ code: "23505", message: "duplicate key" }, what)).toBe("Already there.");
    expect(dbMessage({ code: "23503", message: "fk" }, what)).toBe("Still used.");
    expect(dbMessage({ code: "23503", message: "fk" }, { duplicate: "x" })).toMatch(/still linked/);
    expect(dbMessage({ code: "P0001", message: "this student has submitted forms and cannot be deleted" }, what)).toBe(
      "This student has submitted forms and cannot be deleted.",
    );
  });

  it("returns null for no error and for errors that are bugs", () => {
    expect(dbMessage(null, what)).toBeNull();
    expect(dbMessage({ code: "42P01", message: "relation does not exist" }, what)).toBeNull();
    expect(dbMessage({ message: "fetch failed" }, what)).toBeNull();
  });
});
