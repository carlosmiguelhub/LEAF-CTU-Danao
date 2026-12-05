import { describe, expect, it } from "vitest";
import type { ClassRow, InstructorRow, StudentRow, SubjectRow } from "./kinds";
import { type Reference, resolveClasses, resolveInstructors, resolveStudents, resolveSubjects } from "./resolve";

const ref: Reference = {
  colleges: [
    { id: 1, code: "COT" },
    { id: 4, code: "CEAS" },
  ],
  programs: [{ id: 10, code: "BSIT", collegeId: 1 }],
  instructors: [
    { id: 100, collegeId: 1, lastName: "Dela Cruz", firstName: "Juan", label: "DELA CRUZ, JUAN A. (COT)" },
    { id: 101, collegeId: 4, lastName: "Santos", firstName: "Maria", label: "SANTOS, MARIA (CEAS)" },
    { id: 102, collegeId: 1, lastName: "Santos", firstName: "Maria", label: "SANTOS, MARIA (COT)" },
  ],
  subjects: [
    { id: 200, collegeId: 1, courseCode: "IT 314", title: "Web Systems", label: "IT 314 Web Systems" },
    { id: 201, collegeId: 4, courseCode: "GE 101", title: "Understanding the Self", label: "GE 101" },
  ],
};

const instructor = (o: Partial<InstructorRow>): InstructorRow => ({
  college: "COT",
  last_name: "Lim",
  first_name: "Ben",
  middle_initial: null,
  academic_rank: null,
  ...o,
});

describe("resolveInstructors", () => {
  it("updates exact matches, creates new people, and asks about near ones", () => {
    const r = resolveInstructors(
      [
        { row: 2, data: instructor({ last_name: "DELA CRUZ", first_name: "juan" }) },
        { row: 3, data: instructor({}) },
        { row: 4, data: instructor({ last_name: "Delacruz", first_name: "Juan" }) },
        { row: 5, data: instructor({ college: "XYZ" }) },
      ],
      ref,
      {},
    );
    expect(r.payload.map((p) => [p.id, p.last_name])).toEqual([
      [100, "DELA CRUZ"],
      [null, "Lim"],
    ]);
    expect(r.questions).toEqual([
      { row: 4, incoming: "DELACRUZ, JUAN (COT)", candidates: [{ id: 100, label: "DELA CRUZ, JUAN A. (COT)" }] },
    ]);
    expect(r.errors).toEqual([{ row: 5, message: "Unknown college XYZ" }]);
  });

  it("applies the SAO's answers, ignoring an answer that isn't one of the choices", () => {
    const rows = [{ row: 4, data: instructor({ last_name: "Delacruz", first_name: "Juan" }) }];
    expect(resolveInstructors(rows, ref, { 4: 100 }).payload[0]).toMatchObject({ id: 100 });
    expect(resolveInstructors(rows, ref, { 4: "new" }).payload[0]).toMatchObject({ id: null });
    const forged = resolveInstructors(rows, ref, { 4: 101 });
    expect(forged.payload).toEqual([]);
    expect(forged.questions).toHaveLength(1);
  });
});

describe("resolveSubjects", () => {
  it("treats IT314 as IT 314", () => {
    const row: SubjectRow = { college: "COT", course_code: "IT314", title: "Web Systems", units: 3 };
    expect(resolveSubjects([{ row: 2, data: row }], ref, {}).payload[0]).toMatchObject({
      id: 200,
      course_code: "IT314",
    });
  });
});

describe("resolveClasses", () => {
  const klass = (o: Partial<ClassRow>): ClassRow => ({
    section: { program: "BSIT", year: 3, block: "A", shift: "Day" },
    course_code: "IT 314",
    instructor_last_name: "Dela Cruz",
    instructor_first_name: "Juan",
    subject_college: null,
    instructor_college: null,
    ...o,
  });

  it("finds the subject in the section's college unless another college is given", () => {
    const r = resolveClasses(
      [
        { row: 2, data: klass({}) },
        { row: 3, data: klass({ course_code: "GE 101" }) },
        { row: 4, data: klass({ course_code: "GE 101", subject_college: "CEAS" }) },
      ],
      ref,
    );
    expect(r.payload).toEqual([
      { program_id: 10, year_level: 3, block: "A", shift: "Day", subject_id: 200, instructor_id: 100 },
      { program_id: 10, year_level: 3, block: "A", shift: "Day", subject_id: 201, instructor_id: 100 },
    ]);
    expect(r.errors).toEqual([
      { row: 3, message: "No subject GE 101 in COT. Import subjects first, or fill in Subject college." },
    ]);
  });

  it("needs the instructor college when two instructors share a name", () => {
    const santos = { instructor_last_name: "Santos", instructor_first_name: "Maria" };
    const r = resolveClasses(
      [
        { row: 2, data: klass(santos) },
        { row: 3, data: klass({ ...santos, instructor_college: "CEAS" }) },
        { row: 4, data: klass({ instructor_last_name: "Nobody" }) },
        { row: 5, data: klass({ section: { program: "BSXX", year: 1, block: "A", shift: "Day" } }) },
      ],
      ref,
    );
    expect(r.payload.map((p) => p.instructor_id)).toEqual([101]);
    expect(r.errors.map((e) => e.row)).toEqual([2, 4, 5]);
    expect(r.errors[0]!.message).toBe("2 instructors are named Santos, Maria: fill in Instructor college.");
  });
});

describe("resolveStudents", () => {
  const student = (o: Partial<StudentRow>): StudentRow => ({
    student_id: "2301234",
    last_name: "Santos",
    first_name: "Maria",
    middle_initial: null,
    suffix: null,
    birthdate: "2005-03-14",
    section: { program: "BSIT", year: 3, block: "A", shift: "Day" },
    program: null,
    ...o,
  });

  it("hashes the birthdate on the way in and never passes the date on", () => {
    const r = resolveStudents([{ row: 2, data: student({}) }], ref, (d) => `H(${d})`);
    expect(r.payload[0]).toMatchObject({ birthdate_hash: "H(2005-03-14)", college_id: 1, section: { program_id: 10 } });
    expect(JSON.stringify(r.payload)).not.toContain('"2005-03-14"');
  });

  it("refuses birthdates while the pepper is missing, but imports rows without one", () => {
    const r = resolveStudents(
      [
        { row: 2, data: student({}) },
        { row: 3, data: student({ student_id: "2301235", birthdate: null }) },
      ],
      ref,
      null,
    );
    expect(r.errors).toEqual([
      { row: 2, message: "Birthdates can't be saved yet: BIRTHDATE_PEPPER is not configured." },
    ]);
    expect(r.payload).toHaveLength(1);
  });

  it("takes an irregular student's college from the program; catches a mismatched program", () => {
    const r = resolveStudents(
      [
        { row: 2, data: student({ section: null, program: "BSIT" }) },
        { row: 3, data: student({ program: "BSHM" }) },
      ],
      ref,
      (d) => d,
    );
    expect(r.payload[0]).toMatchObject({ college_id: 1, section: null });
    expect(r.errors).toEqual([{ row: 3, message: "Program BSHM doesn't match section BSIT 3A Day" }]);
  });
});
