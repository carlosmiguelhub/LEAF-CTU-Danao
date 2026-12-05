import { describe, expect, it } from "vitest";
import {
  classForm,
  collegeForm,
  instructorForm,
  newStudentForm,
  orIlike,
  pageOf,
  programForm,
  searchTerm,
  studentForm,
  subjectForm,
  voidForm,
} from "./forms";

const first = (r: { success: boolean; error?: { issues: { message: string }[] } }) => r.error?.issues[0]?.message;

describe("record forms", () => {
  it("instructor: tidies like an import", () => {
    expect(
      instructorForm.parse({
        college_id: "1",
        last_name: " dela  Cruz ",
        first_name: "Juan",
        middle_initial: "a.",
        academic_rank: "Instructor I",
      }),
    ).toEqual({
      college_id: 1,
      last_name: "dela Cruz",
      first_name: "Juan",
      middle_initial: "A",
      academic_rank: "INSTRUCTOR I",
    });
    expect(
      first(
        instructorForm.safeParse({
          college_id: "1",
          last_name: "",
          first_name: "J",
          middle_initial: "",
          academic_rank: "",
        }),
      ),
    ).toBe("Enter the last name.");
  });

  it("subject: code upper-cased, units optional", () => {
    expect(subjectForm.parse({ college_id: "1", course_code: "it 314", title: "Web", units: "" })).toMatchObject({
      course_code: "IT 314",
      units: null,
    });
    expect(first(subjectForm.safeParse({ college_id: "1", course_code: "IT 1", title: "T", units: "x" }))).toMatch(
      /Units/,
    );
  });

  it("student: birthdate optional on edit, required format when given; new students need a 7-digit ID", () => {
    const base = { last_name: "Santos", first_name: "Maria", middle_initial: "", suffix: "jr.", college_id: "1" };
    expect(studentForm.parse({ ...base, birthdate: "" })).toMatchObject({ birthdate: null, suffix: "JR" });
    expect(studentForm.parse({ ...base, birthdate: "2005-03-14" }).birthdate).toBe("2005-03-14");
    expect(first(studentForm.safeParse({ ...base, birthdate: "2005-02-30" }))).toBe("Enter a real date.");
    expect(first(newStudentForm.safeParse({ ...base, birthdate: "", student_id: "123" }))).toBe(
      "Student ID must be 7 digits.",
    );
  });

  it("program and college codes", () => {
    expect(programForm.parse({ college_id: "1", code: "bit-elx", name: "BIT Electronics" }).code).toBe("BIT-ELX");
    expect(programForm.safeParse({ college_id: "1", code: "BS IT", name: "x" }).success).toBe(false);
    expect(collegeForm.safeParse({ code: "C1", name: "x" }).success).toBe(false);
  });

  it("class: reads the section like an import", () => {
    expect(
      classForm.parse({ semester_id: "1", section: "bsit 3a night", subject_id: "2", instructor_id: "3" }).section,
    ).toEqual({
      program: "BSIT",
      year: 3,
      block: "A",
      shift: "Night",
    });
  });

  it("void: needs a real reason", () => {
    const id = "6f1c2b9e-1d2a-4c3b-8a7e-0b1c2d3e4f50";
    expect(first(voidForm.safeParse({ response_id: id, reason: "  ok " }))).toMatch(/Say why/);
    expect(voidForm.parse({ response_id: id, reason: "Student rated the wrong class" }).reason).toBe(
      "Student rated the wrong class",
    );
  });
});

describe("search", () => {
  it("keeps names and IDs, drops filter syntax", () => {
    expect(searchTerm("  Dela Cruz ")).toBe("Dela Cruz");
    expect(searchTerm("Peña")).toBe("Peña");
    expect(searchTerm('x"),id.eq.1,(y')).toBe("xid.eq.1y");
    expect(searchTerm("a*b%c\\d")).toBe("abcd");
  });

  it("builds an or() filter only when there is something to search", () => {
    expect(orIlike(["last_name", "first_name"], "cruz")).toBe('last_name.ilike."*cruz*",first_name.ilike."*cruz*"');
    expect(orIlike(["last_name"], " ,() ")).toBe("");
  });

  it("reads ?page= safely", () => {
    expect(pageOf("3")).toBe(3);
    expect(pageOf("0")).toBe(1);
    expect(pageOf("abc")).toBe(1);
    expect(pageOf(undefined)).toBe(1);
  });
});
