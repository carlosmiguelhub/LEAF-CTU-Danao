import { describe, expect, it } from "vitest";
import { checkSchema, checkVerdict } from "./check";
import { codesMatch, formatCode, parseCode, readReceiptSecret, receiptCode } from "./code";
import { type ReceiptRaw, receiptView, remaining } from "./view";

const SECRET = "s".repeat(40);
const IDS = ["b6f1c0de-0000-4000-8000-000000000002", "a1e2c3d4-0000-4000-8000-000000000001"];

describe("receiptCode", () => {
  it("is LEAF-XXXX-XXXX in Crockford base32, and stable", () => {
    const code = receiptCode(SECRET, 3, 42, IDS);
    expect(code).toMatch(/^LEAF-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(receiptCode(SECRET, 3, 42, IDS)).toBe(code);
  });

  it("doesn't depend on the order of the responses", () => {
    expect(receiptCode(SECRET, 3, 42, [...IDS].reverse())).toBe(receiptCode(SECRET, 3, 42, IDS));
  });

  it("changes with the period, the student, the forms and the secret", () => {
    const code = receiptCode(SECRET, 3, 42, IDS);
    expect(receiptCode(SECRET, 4, 42, IDS)).not.toBe(code);
    expect(receiptCode(SECRET, 3, 43, IDS)).not.toBe(code);
    expect(receiptCode(SECRET, 3, 42, IDS.slice(1))).not.toBe(code);
    expect(receiptCode("t".repeat(40), 3, 42, IDS)).not.toBe(code);
  });

  it("refuses a short secret", () => {
    expect(() => receiptCode("short", 1, 1, [])).toThrow(/RECEIPT_SECRET/);
  });
});

describe("parseCode", () => {
  it("accepts what an SAO might type", () => {
    expect(parseCode("LEAF-7K3M-Q9TD")).toBe("LEAF-7K3M-Q9TD");
    expect(parseCode("leaf 7k3m q9td")).toBe("LEAF-7K3M-Q9TD");
    expect(parseCode("7K3MQ9TD")).toBe("LEAF-7K3M-Q9TD");
    expect(parseCode(" 7k3m-q9td ")).toBe("LEAF-7K3M-Q9TD");
  });

  it("reads O as 0 and I or L as 1", () => {
    expect(parseCode("LEAF-O1IL-0000")).toBe("LEAF-0111-0000");
  });

  it("refuses anything else", () => {
    expect(parseCode("")).toBeNull();
    expect(parseCode("LEAF-7K3M-Q9T")).toBeNull();
    expect(parseCode("LEAF-7K3M-Q9TDX")).toBeNull();
    expect(parseCode("LEAF-7K3M-Q9TU")).toBeNull(); // U is not in the alphabet
  });

  it("round-trips a real code", () => {
    const code = receiptCode(SECRET, 1, 2, IDS);
    expect(parseCode(code)).toBe(code);
    expect(parseCode(code.toLowerCase())).toBe(code);
  });
});

describe("codesMatch and the secret", () => {
  it("compares codes", () => {
    expect(codesMatch(formatCode("7K3MQ9TD"), "LEAF-7K3M-Q9TD")).toBe(true);
    expect(codesMatch("LEAF-7K3M-Q9TD", "LEAF-7K3M-Q9TE")).toBe(false);
    expect(codesMatch("LEAF-7K3M-Q9TD", "LEAF")).toBe(false);
  });

  it("reads RECEIPT_SECRET only when it is real", () => {
    expect(readReceiptSecret({})).toBeNull();
    expect(readReceiptSecret({ RECEIPT_SECRET: "placeholder-change-me" })).toBeNull();
    expect(readReceiptSecret({ RECEIPT_SECRET: "short" })).toBeNull();
    expect(readReceiptSecret({ RECEIPT_SECRET: SECRET })).toBe(SECRET);
  });
});

type Status = ReceiptRaw["classes"][number]["status"];
const raw = (...statuses: Status[]): ReceiptRaw => ({
  period_id: 7,
  period_status: "closed",
  academic_year: "2026-2027",
  term: "1st",
  classes: statuses.map((status, i) => ({
    class_id: i + 1,
    course_code: `IT 31${i}`,
    title: "Title",
    section: "BSIT 3A Day",
    last_name: "Abad",
    first_name: "Ana",
    middle_initial: null,
    status,
    response_id: status === "done" ? `r${i}` : null,
    submitted_at: status === "done" ? "2026-12-06T06:14:00Z" : null,
  })),
});

describe("receiptView: a receipt only once every form is submitted", () => {
  it.each([
    ["none of 5", ["not_started", "not_started", "not_started", "not_started", "not_started"], 0, 5],
    ["1 of 5", ["done", "not_started", "not_started", "in_progress", "not_started"], 1, 5],
    ["4 of 5", ["done", "done", "done", "done", "in_progress"], 4, 5],
  ] as const)("%s: not complete", (_, statuses, done, total) => {
    const v = receiptView(raw(...statuses));
    expect(v).toMatchObject({ complete: false, done, total });
  });

  it("5 of 5: complete, with every submitted response for the code", () => {
    const v = receiptView(raw("done", "done", "done", "done", "done"));
    expect(v).toMatchObject({ complete: true, done: 5, total: 5, periodLabel: "First Semester, SY 2026-2027" });
    expect(v.responseIds).toEqual(["r0", "r1", "r2", "r3", "r4"]);
    expect(remaining(v)).toEqual([]);
  });

  it("4 submitted and 1 'not my class': complete", () => {
    const v = receiptView(raw("done", "done", "not_mine", "done", "done"));
    expect(v).toMatchObject({ complete: true, done: 4, total: 4 });
    expect(v.lines.find((l) => l.status === "not_mine")?.submittedAt).toBeNull();
  });

  it("a voided form counts as not submitted (the database returns it as not started)", () => {
    expect(receiptView(raw("done", "not_started")).complete).toBe(false);
  });

  it("every class marked 'not my class': no receipt", () => {
    expect(receiptView(raw("not_mine", "not_mine"))).toMatchObject({ complete: false, total: 0 });
  });

  it("lists what is left, in order", () => {
    const v = receiptView(raw("done", "in_progress", "not_mine", "not_started"));
    expect(remaining(v).map((l) => l.classId)).toEqual([2, 4]);
  });
});

describe("the SAO's check", () => {
  it("validates the Student ID and the code", () => {
    expect(checkSchema.safeParse({ studentId: " 1234567 ", code: "leaf 7k3m q9td" }).data).toEqual({
      studentId: "1234567",
      code: "LEAF-7K3M-Q9TD",
    });
    const bad = checkSchema.safeParse({ studentId: "12345", code: "nope" });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues.map((i) => i.path[0])).toEqual(["studentId", "code"]);
  });

  it("gives one verdict per case", () => {
    const code = "LEAF-7K3M-Q9TD";
    expect(checkVerdict(null, code)).toBe("no_period");
    expect(checkVerdict({ complete: false, code: null }, code)).toBe("incomplete");
    expect(checkVerdict({ complete: true, code }, code)).toBe("match");
    expect(checkVerdict({ complete: true, code: "LEAF-0000-0000" }, code)).toBe("mismatch");
  });
});

describe("the receipt PDF", () => {
  it("prints the student, every class, the count and the code, and nothing like a score", async () => {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const { renderReceipt } = await import("./receipt-pdf");
    const pdf = await renderReceipt({
      name: "REYES, Jo",
      studentId: "1234567",
      sections: "BSIT 3A Day",
      period: "First Semester, SY 2026-2027",
      lines: [
        { courseCode: "IT 311", instructor: "ABAD, Ana", submitted: "Dec 6, 2026, 2:14 PM" },
        { courseCode: "IT 314", instructor: "BAUTISTA, Ana", submitted: null },
      ],
      done: 1,
      total: 1,
      code: "LEAF-7K3M-Q9TD",
      issued: "Dec 6, 2026, 2:20 PM",
    });
    const out = await extractText(await getDocumentProxy(new Uint8Array(pdf)), { mergePages: true });
    const text = out.text.replace(/\s+/g, " ");
    const totalPages = out.totalPages;
    expect(totalPages).toBe(1);
    for (const s of [
      "EVALUATION COMPLETE",
      "REYES, Jo",
      "1234567",
      "IT 311",
      "Submitted Dec 6, 2026, 2:14 PM",
      "Removed: not my class",
      "1 of 1 forms submitted",
      "LEAF-7K3M-Q9TD",
    ])
      expect(text).toContain(s);
    expect(text).not.toMatch(/\d\.\d\d/);
  });
});
