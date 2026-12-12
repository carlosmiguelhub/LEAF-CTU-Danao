import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { excelSerialToIso, middleInitial, parseDate, parseSection, sectionCode, suffix } from "./cells";
import { KINDS, KIND_KEYS, type KindKey, type StudentRow } from "./kinds";
import { readTable } from "./sheet";
import { jaroWinkler, matchInstructor, matchSubject } from "./similar";
import { templateCsv } from "./templates";
import { type RowResult, mapHeaders, validateSheet } from "./validate";

/** Small made-up uploads with deliberate mistakes, as the SAO's CSV files would arrive. Row 1 is the header. */
const UPLOADS: Record<string, string> = {
  "instructors.csv": `College,Last name,First name,Middle initial,Academic rank
COT,Dela Cruz,Juan,A.,Instructor I
COT,Reyes,Ana,,Asst. Prof. II
cot,  dela cruz ,JUAN,,
CEAS,Santos,Maria,Bautista,
XX1,Lim,Ben,,
COE,,Pedro,,
`,
  "subjects.csv": `College,Course code,Title,Units
COT,IT 314,Web Systems and Technologies,3
COT,it  315,Information Assurance and Security,3
CEAS,GE 101,Understanding the Self,3
COT,IT314,Web Systems and Technologies,3
COT,IT 316,,3
COT,IT 317,Capstone Project 1,three
`,
  "classes.csv": `Section,Course code,Instructor last name,Instructor first name,Subject college,Instructor college
BSIT 3A,IT 314,Dela Cruz,Juan,,
BSIT 3A Night,IT 315,Reyes,Ana,,
BSIT 3A,GE 101,Santos,Maria,CEAS,CEAS
BSIT3,IT 314,Dela Cruz,Juan,,
BSIT 3A,IT 314,dela cruz,juan,,
`,
  "students.csv": `Student ID,Last name,First name,Middle initial,Suffix,Birthdate,Section,Program
2301234,Santos,Maria,B,,2005-03-14,BSIT 3A,
2301235,Garcia,Jose,,Jr.,03/04/2005,BSIT 3A,
2301236,Tan,Liza,,,"March 9, 2004",,BSIT
221-0193,Balagtas,Carlos,,Jr,2005-01-01,BSIT 3B,
2301237,Coronel,Diana,,,2005-02-30,BSIT 3A,
2301238,Lopez,Mark,,,,,
2301234,Santos,Maria,,,2005-03-14,BSIT 3A,
`,
  "irregular-class-lists.csv": `Student ID,Class section,Course code,Instructor last name
2301236,BSIT 3A,IT 314,
2301236,BSIT 3A Night,IT 315,Reyes
123,BSIT 3A,IT 314,
`,
};

const fixture = (name: string) => readTable(new TextEncoder().encode(UPLOADS[name]!).buffer as ArrayBuffer, name);
const errorsOf = <T>(rows: RowResult<T>[]) =>
  Object.fromEntries(rows.filter((r) => !r.ok).map((r) => [r.row, (r as { errors: string[] }).errors]));
const dataOf = <T>(rows: RowResult<T>[]) => rows.flatMap((r) => (r.ok ? [r.data] : []));

describe("cells", () => {
  it("reads sections the way people type them", () => {
    expect(parseSection("BSIT 3A")).toEqual({ program: "BSIT", year: 3, block: "A", shift: "Day" });
    expect(parseSection("bsit-3a night")).toEqual({ program: "BSIT", year: 3, block: "A", shift: "Night" });
    expect(parseSection("BIT-ELX 2B")).toMatchObject({ program: "BIT-ELX", year: 2, block: "B" });
    expect(parseSection("BSIT 3 A N")).toMatchObject({ block: "A", shift: "Night" });
    expect(sectionCode(parseSection(" BSIT  4C ")!)).toBe("BSIT 4C Day");
    expect(parseSection("BSIT")).toBeNull();
    expect(parseSection("BSIT 9A")).toBeNull();
    expect(parseSection("3A BSIT")).toBeNull();
  });

  it("reads dates month first, and refuses impossible ones", () => {
    expect(parseDate("2005-03-14")).toBe("2005-03-14");
    expect(parseDate("03/04/2005")).toBe("2005-03-04");
    expect(parseDate("3-4-2005")).toBe("2005-03-04");
    expect(parseDate("March 9, 2004")).toBe("2004-03-09");
    expect(parseDate("Sept. 30 2004")).toBe("2004-09-30");
    expect(parseDate("2005-02-30")).toBeNull();
    expect(parseDate("14/03/2005")).toBeNull();
    expect(parseDate("yesterday")).toBeNull();
  });

  it("turns Excel date serials into dates", () => {
    expect(excelSerialToIso(38425)).toBe("2005-03-14");
    expect(excelSerialToIso(38425.75)).toBe("2005-03-14"); // a time of day doesn't move the date
    expect(excelSerialToIso(61)).toBe("1900-03-01");
    expect(excelSerialToIso(-5)).toBeNull();
  });

  it("tidies middle initials and suffixes", () => {
    expect(middleInitial("b.")).toBe("B");
    expect(middleInitial("Bautista")).toBe("B");
    expect(middleInitial("")).toBeNull();
    expect(suffix("jr.")).toBe("JR");
    expect(suffix("")).toBeNull();
  });
});

describe("templates", () => {
  it.each(KIND_KEYS)("the %s template's headers map back to every column", (kind: KindKey) => {
    const [header, example] = readTable(new TextEncoder().encode(templateCsv(kind)).buffer as ArrayBuffer, "t.csv");
    expect(mapHeaders(kind, header!).map).toEqual(KINDS[kind].columns.map((c) => c.key));
    expect(example).toHaveLength(KINDS[kind].columns.length);
  });

  it.each(KIND_KEYS)("the %s template's example row is valid", (kind: KindKey) => {
    const table = readTable(new TextEncoder().encode(templateCsv(kind)).buffer as ArrayBuffer, "t.csv");
    const result = validateSheet(kind, table);
    expect(result.fileErrors).toEqual([]);
    expect(result.invalid).toBe(0);
  });
});

describe("validateSheet", () => {
  it("instructors: tidies names, flags bad colleges, blanks and duplicates", () => {
    const r = validateSheet("instructors", fixture("instructors.csv"));
    expect(r.valid).toBe(3);
    expect(errorsOf(r.rows)).toEqual({
      4: ["Same as row 2"],
      6: ["College must be a code like COT or CEAS"],
      7: ["Last name is missing"],
    });
    expect(dataOf(r.rows)[0]).toEqual({
      college: "COT",
      last_name: "Dela Cruz",
      first_name: "Juan",
      middle_initial: "A",
      academic_rank: "INSTRUCTOR I",
    });
    expect(dataOf(r.rows)[2]).toMatchObject({ college: "CEAS", middle_initial: "B" });
  });

  it("subjects: IT314 is a duplicate of IT 314; units must be a number", () => {
    const r = validateSheet("subjects", fixture("subjects.csv"));
    expect(errorsOf(r.rows)).toEqual({
      5: ["Same as row 2"],
      6: ["Title is missing"],
      7: ["Units must be a number like 3 or 1.5"],
    });
    expect(dataOf(r.rows)[1]).toMatchObject({ course_code: "IT 315", units: 3 });
  });

  it("classes: needs a readable section, and catches the same class twice", () => {
    const r = validateSheet("classes", fixture("classes.csv"));
    expect(errorsOf(r.rows)).toEqual({
      5: ['Section "BSIT3" should look like BSIT 3A or BSIT 3A Night'],
      6: ["Same as row 2"],
    });
    expect(dataOf(r.rows)[1]).toMatchObject({ section: { shift: "Night" }, subject_college: null });
    expect(dataOf(r.rows)[2]).toMatchObject({ subject_college: "CEAS", instructor_college: "CEAS" });
  });

  it("students: 7-digit IDs, real birthdates, a section or a program", () => {
    const r = validateSheet<StudentRow>("students", fixture("students.csv"));
    expect(errorsOf(r.rows)).toEqual({
      5: ["Student ID must be 7 digits"],
      6: ["Birthdate must be a real date, e.g. 2005-03-14 or 03/14/2005"],
      7: ["Give a section (block students) or a program (irregular students)"],
      8: ["Same as row 2"],
    });
    const [maria, jose, liza] = dataOf(r.rows);
    expect(maria).toMatchObject({ birthdate: "2005-03-14", section: { program: "BSIT", year: 3, block: "A" } });
    expect(jose).toMatchObject({ birthdate: "2005-03-04", suffix: "JR" });
    expect(liza).toMatchObject({ birthdate: "2004-03-09", section: null, program: "BSIT" });
  });

  it("irregular class lists", () => {
    const r = validateSheet("enrolments", fixture("irregular-class-lists.csv"));
    expect(errorsOf(r.rows)).toEqual({ 4: ["Student ID must be 7 digits"] });
    expect(dataOf(r.rows)[1]).toMatchObject({ instructor_last_name: "Reyes", section: { shift: "Night" } });
  });

  it("refuses a file without the required columns, naming them", () => {
    const r = validateSheet("students", [
      ["Name", "Section"],
      ["Maria", "BSIT 3A"],
    ]);
    expect(r.fileErrors).toEqual(["Missing columns: Student ID, Last name, First name"]);
    expect(r.ignoredColumns).toEqual(["Name"]);
  });

  it("accepts the SAO's own header spellings", () => {
    const r = validateSheet("students", [
      ["ID No.", "Surname", "Given Name", "M.I.", "Date of Birth", "Year & Section"],
      ["2301234", "Santos", "Maria", "B", "2005-03-14", "BSIT 3A"],
    ]);
    expect(r.fileErrors).toEqual([]);
    expect(r.valid).toBe(1);
  });

  it("skips blank rows but keeps spreadsheet row numbers", () => {
    const r = validateSheet("instructors", [
      ["College", "Last name", "First name"],
      ["", "", ""],
      ["COT", "Reyes", ""],
    ]);
    expect(errorsOf(r.rows)).toEqual({ 3: ["First name is missing"] });
  });
});

describe("Excel files", () => {
  it("reads date cells as dates and keeps leading zeros of formatted IDs", () => {
    const ws = XLSX.utils.aoa_to_sheet(
      [
        ["Student ID", "Last name", "First name", "Birthdate", "Section"],
        [2301234, "Santos", "Maria", new Date(Date.UTC(2005, 2, 14)), "BSIT 3A"],
        [123456, "Cruz", "Ana", "03/04/2005", "BSIT 3A"],
      ],
      { cellDates: true },
    );
    ws["A3"]!.z = "0000000";
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    const buf: ArrayBuffer = XLSX.write(wb, { type: "array", bookType: "xlsx" });

    const table = readTable(buf, "students.xlsx");
    expect(table[1]).toEqual(["2301234", "Santos", "Maria", "2005-03-14", "BSIT 3A"]);
    expect(table[2]![0]).toBe("0123456");
    expect(validateSheet("students", table).valid).toBe(2);
  });
});

describe("same one?", () => {
  const existing = [
    { id: 1, collegeId: 1, lastName: "Dela Cruz", firstName: "Juan", label: "DELA CRUZ, JUAN A. (COT)" },
    { id: 2, collegeId: 1, lastName: "Reyes", firstName: "Ana", label: "REYES, ANA (COT)" },
    { id: 3, collegeId: 4, lastName: "Santos", firstName: "Maria", label: "SANTOS, MARIA (CEAS)" },
  ];

  it("scores similar names high and different ones low", () => {
    expect(jaroWinkler("delacruz juan", "delacruz juan")).toBe(1);
    expect(jaroWinkler("delacruz juan", "dellacruz juan")).toBeGreaterThan(0.95);
    expect(jaroWinkler("reyes ana", "santos maria")).toBeLessThan(0.6);
  });

  it("updates an exact match without asking", () => {
    expect(matchInstructor({ collegeId: 1, lastName: "DELA  CRUZ", firstName: "juan" }, existing)).toEqual({
      kind: "exact",
      id: 1,
    });
  });

  it("asks about a near spelling in the same college", () => {
    expect(matchInstructor({ collegeId: 1, lastName: "Delacruz", firstName: "Juan" }, existing)).toEqual({
      kind: "ask",
      candidates: [{ id: 1, label: "DELA CRUZ, JUAN A. (COT)" }],
    });
    expect(matchInstructor({ collegeId: 1, lastName: "Reyes", firstName: "Anna" }, existing).kind).toBe("ask");
  });

  it("asks when the exact name is in another college, but not about a near name there", () => {
    expect(matchInstructor({ collegeId: 1, lastName: "Santos", firstName: "Maria" }, existing)).toMatchObject({
      kind: "ask",
      candidates: [{ id: 3 }],
    });
    expect(matchInstructor({ collegeId: 1, lastName: "Santos", firstName: "Marie" }, existing).kind).toBe("new");
  });

  it("creates someone clearly new", () => {
    expect(matchInstructor({ collegeId: 1, lastName: "Lim", firstName: "Ben" }, existing)).toEqual({ kind: "new" });
  });

  it("subjects: same code ignoring spaces is the same; same title under a new code is asked", () => {
    const subjects = [{ id: 7, collegeId: 1, courseCode: "IT 314", title: "Web Systems", label: "IT 314 Web Systems" }];
    expect(matchSubject({ collegeId: 1, courseCode: "IT314", title: "Anything" }, subjects)).toEqual({
      kind: "exact",
      id: 7,
    });
    expect(matchSubject({ collegeId: 1, courseCode: "IT 414", title: "web systems" }, subjects).kind).toBe("ask");
    expect(matchSubject({ collegeId: 1, courseCode: "IT 315", title: "Security" }, subjects)).toEqual({ kind: "new" });
    expect(matchSubject({ collegeId: 2, courseCode: "IT 314", title: "Web Systems" }, subjects)).toEqual({
      kind: "new",
    });
  });
});
