import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extractText, getDocumentProxy } from "unpdf";
import { beforeAll, describe, expect, it } from "vitest";
import { renderCollegeReport } from "@/modules/reports/college-pdf";
import { renderInstructorReport } from "@/modules/reports/instructor-pdf";
import { type DetailDb, detailFromDb } from "@/modules/results/detail";
import {
  type InstructorRow,
  type PersonDb,
  type SumDb,
  buildRows,
  filterRows,
  personFromDb,
  totalsByInstructor,
} from "@/modules/results/table";
import { ITEMS } from "@/modules/sast/instrument";
import { showMean } from "@/modules/sast/scoring";
import { type Db, freshDb, one } from "./harness";

/**
 * Phase 10 acceptance: seed the forms in tests/fixtures/results, close the period, make the PDFs, read their text
 * back and compare every number with the hand-calculated sheets (see that folder's README).
 */

const FIXTURE = join(__dirname, "..", "fixtures", "results");

/** A small CSV reader: quoted cells may hold commas. */
function csv(file: string): Record<string, string>[] {
  const [head, ...lines] = readFileSync(join(FIXTURE, file), "utf8").trim().split(/\r?\n/);
  const cells = (line: string) =>
    [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].slice(0, -1).map((m) => m[2] ?? m[1] ?? "");
  const keys = cells(head!);
  return lines.map((l) => Object.fromEntries(cells(l).map((v, i) => [keys[i], v])));
}

async function pdfLines(buf: Buffer): Promise<{ pages: string[][]; size: number[] }> {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: false });
  const page = await pdf.getPage(1);
  if (process.env.DUMP_PDF) console.log(JSON.stringify(text));
  return { pages: (text as string[]).map((t) => t.split("\n").map((l) => l.trim())), size: page.view };
}

describe("SAST results from seeded forms (tests/fixtures/results)", () => {
  let db: Db;
  let period: number;
  let cot: number;
  let ids: Record<string, number>;
  let rows: InstructorRow[];

  beforeAll(async () => {
    db = await freshDb();
    const admin = await one<string>(db, `insert into auth.users (email) values ('sao@example.test') returning id`);
    await db.query(`insert into admins (user_id, display_name, email) values ($1, 'Test SAO', 'sao@example.test')`, [
      admin,
    ]);
    const semester = await one<number>(db, `select id from semesters where is_current`);
    cot = await one<number>(db, `select id from colleges where code = 'COT'`);
    const cme = await one<number>(db, `select id from colleges where code = 'CME'`);
    const bsit = await one<number>(db, `select id from programs where code = 'BSIT'`);
    const section = (block: string) =>
      one<number>(db, `select ensure_section($1, $2::smallint, 3::smallint, $3, 'Day')`, [semester, bsit, block]);
    const sections = { "3A": await section("A"), "3B": await section("B") };

    const teachers = [
      ["bautista", "Bautista", "Ana", "L", cot, ["3A", "3B"]],
      ["abad", "Abad", "Ben", null, cot, ["3A"]],
      ["cruz", "Cruz", "Carla", "M.", cot, ["3B"]],
      ["delacruz", "Dela Cruz", "Dante", null, cot, ["3B"]],
      ["egoy", "Egoy", "Eva", null, cme, ["3A"]],
      ["flores", "Flores", "Fe", null, cot, ["3B"]],
    ] as const;
    ids = {};
    const classes: Record<string, number> = {};
    for (const [key, last, first, mi, college, blocks] of teachers) {
      ids[key] = await one<number>(
        db,
        `insert into instructors (college_id, last_name, first_name, middle_initial, academic_rank)
         values ($1, $2, $3, $4, 'INSTRUCTOR I') returning id`,
        [college, last, first, mi],
      );
      const subject = await one<number>(
        db,
        `insert into subjects (college_id, course_code, title) values ($1, $2, 'Subject') returning id`,
        [college, `T ${key.toUpperCase()}`],
      );
      for (const b of blocks) {
        classes[`${key}-${b}`] = await one<number>(
          db,
          `insert into classes (semester_id, instructor_id, subject_id, section_id) values ($1, $2, $3, $4) returning id`,
          [semester, ids[key], subject, sections[b]],
        );
      }
    }
    const students: Record<string, number> = {};
    for (let n = 1; n <= 8; n++) {
      students[`s${n}`] = await one<number>(
        db,
        `insert into students (student_id, last_name, first_name, college_id) values ($1, 'Student', $2, $3) returning id`,
        [`300000${n}`, `S${n}`, cot],
      );
      await db.query(`insert into student_sections values ($1, $2)`, [
        students[`s${n}`],
        n <= 4 ? sections["3A"] : sections["3B"],
      ]);
    }

    period = await one<number>(db, `select create_period('2026-2027', '1st', $1::smallint[], null, null, $2)`, [
      [cot],
      admin,
    ]);
    await db.query(`select open_period($1, $2)`, [period, admin]);

    for (const f of csv("forms.csv")) {
      const klass = classes[f.class!]!;
      const student = students[f.student!]!;
      const scores = [...`${f.part_i}${f.part_ii}${f.part_iii}`].map(Number);
      expect(scores).toHaveLength(30);
      for (let i = 0; i < 30; i++) {
        await db.query(`select student_save_answer($1, $2, $3, $4)`, [student, klass, i + 1, scores[i]]);
      }
      if (f.comment) await db.query(`select student_save_comment($1, $2, $3)`, [student, klass, f.comment]);
      if (f.status === "in_progress") continue;
      await db.query(`select student_submit($1, $2)`, [student, klass]);
      if (f.status === "voided") {
        await db.query(
          `update responses set voided_by = $1, void_reason = 'Duplicate form'
           where class_id = $2 and enrolment_id = (select id from enrolments where student_id = $3 and class_id = $2)`,
          [admin, klass, student],
        );
      }
    }
    await db.query(`select close_period($1, $2)`, [period, admin]);
    // Edits after closing never change the report: it reads the snapshot taken at close.
    await db.query(`update instructors set last_name = 'Renamed' where id = $1`, [ids.bautista]);

    const people = (await db.query<PersonDb>(`select * from period_result_instructors($1)`, [period])).rows;
    const sums = (await db.query<SumDb>(`select * from period_instructor_sums($1)`, [period])).rows;
    rows = buildRows(people.map(personFromDb), totalsByInstructor(sums));
  });

  const expected = () => csv("sast-cot-expected.csv");
  const cotRows = () => filterRows(rows, { college: cot, program: null, flagged: false, q: "" });

  it("lists the COT instructors with counted forms, and the numbers match the sheet", () => {
    const got = cotRows();
    expect(got.map((r) => r.name)).toEqual(expected().map((e) => e.name));
    for (const [i, e] of expected().entries()) {
      const r = got[i]!.result;
      expect(r.forms, e.name).toBe(Number(e.forms));
      expect(
        r.parts.map((p) => [showMean(p.mean), p.vd]),
        e.name,
      ).toEqual([
        [e.management, e.vd_i],
        [e.performance, e.vd_ii],
        [e.personality, e.vd_iii],
      ]);
      expect([showMean(r.overall.mean), r.overall.vd], e.name).toEqual([e.overall, e.vd]);
      expect(r.flagged, e.name).toBe(e.flagged === "yes");
    }
  });

  it("returns sums, counts and comment text only: nothing that points to a student", async () => {
    const calls = [
      `period_result_instructors(${period})`,
      `period_instructor_sums(${period})`,
      ...["period_instructor_classes", "period_class_sums", "period_item_sums", "period_instructor_comments"].map(
        (fn) => `${fn}(${period}, ${ids.bautista})`,
      ),
    ];
    for (const call of calls) {
      const { fields } = await db.query(`select * from ${call} limit 1`);
      expect(
        fields.map((f) => f.name).filter((c) => /student|enrol|response|submitted_at|created/.test(c)),
        call,
      ).toEqual([]);
    }
  });

  it("puts each instructor in their own college and leaves out those with no forms", () => {
    expect(rows.find((r) => r.instructorId === ids.egoy)).toMatchObject({ collegeCode: "CME", name: "EGOY, EVA" });
    expect(rows.some((r) => r.instructorId === ids.flores)).toBe(false);
  });

  it("prints the same numbers in the college PDF, on long bond", async () => {
    const buf = await renderCollegeReport({
      college: { code: "COT", name: "College of Technology" },
      semester: "First Semester, SY 2026-2027",
      rows: cotRows(),
      generated: "6 Dec 2026, 9:00 AM",
    });
    const { pages, size } = await pdfLines(buf);
    expect(size).toEqual([0, 0, 612, 936]);
    expect(pages).toHaveLength(1);
    const lines = pages[0]!;
    for (const want of [
      "CEBU TECHNOLOGICAL UNIVERSITY",
      "COLLEGE OF TECHNOLOGY",
      "STUDENTS' ASSESSMENT SURVEY FOR TEACHERS (SAST)",
      "CONSOLIDATED REPORT",
      "First Semester, SY 2026-2027",
      "Prepared by:",
      "Checked and Verified:",
      "Certified Proper and In Order:",
    ]) {
      expect(lines, want).toContain(want);
    }
    for (const e of expected()) {
      const row = [
        e.no,
        e.name,
        e.management,
        e.vd_i,
        e.performance,
        e.vd_ii,
        e.personality,
        e.vd_iii,
        e.overall,
        e.vd,
      ];
      expect(lines).toContain(row.join(" "));
    }
    expect(lines.join(" ")).not.toMatch(/EGOY|FLORES/);
  });

  it("prints the instructor PDF: pooled result, response rate, item means, unnamed comments", async () => {
    const q = async <T>(fn: string) => (await db.query<T>(`select * from ${fn}($1, $2)`, [period, ids.bautista])).rows;
    const person = rows.find((r) => r.instructorId === ids.bautista)!;
    const detail = detailFromDb(person, {
      classes: await q<DetailDb["classes"][number]>("period_instructor_classes"),
      classSums: await q<DetailDb["classSums"][number]>("period_class_sums"),
      itemSums: await q<DetailDb["itemSums"][number]>("period_item_sums"),
      comments: await q<DetailDb["comments"][number]>("period_instructor_comments"),
    });
    expect(detail.result).toEqual(person.result);
    expect(detail.rate).toEqual({ submitted: 4, due: 8 });
    // 2 forms in each class: under the minimum, so per-class means are hidden; the pooled 4 show in full.
    expect(detail.classes.map((c) => [c.section, c.forms, c.due, c.hidden, c.result])).toEqual([
      ["BSIT 3A Day", 2, 4, true, null],
      ["BSIT 3B Day", 2, 4, true, null],
    ]);
    expect(detail.detailHidden).toBe(false);
    expect(detail.comments.sort()).toEqual(["Explains the lessons clearly.", "Salamat sir 😊"]);

    const buf = await renderInstructorReport({ detail, semester: "First Semester, SY 2026-2027", generated: "now" });
    const { pages, size } = await pdfLines(buf);
    expect(size).toEqual([0, 0, 612, 936]);
    const lines = pages.flat();
    // Long statements wrap onto a second line: read the text as one run.
    const text = lines.join(" ");
    expect(text).toContain("Instructor: BAUTISTA, ANA L.");
    expect(text).toContain("Respondents: 4 counted forms");
    expect(text).toContain("Response rate: 50.0% (4 of 8 students)");
    const e = expected().find((x) => x.name === "BAUTISTA, ANA L.")!;
    expect(lines).toContain(`I. Management ${e.management} ${e.vd_i} · Outstanding`);
    expect(lines).toContain(`II. Performance ${e.performance} ${e.vd_ii} · Outstanding`);
    expect(lines).toContain(`III. Personality ${e.personality} ${e.vd_iii} · Satisfactory`);
    expect(lines).toContain(`Overall ${e.overall} ${e.vd} · Very Satisfactory`);
    for (const item of csv("bautista-items.csv")) {
      const statement = ITEMS[Number(item.item) - 1]!.text;
      expect(text, `item ${item.item}`).toContain(`${item.item} ${statement} ${item.mean} ${item.vd}`);
    }
    expect(lines).toContain("T BAUTISTA BSIT 3A Day 2 / 4 Under 3 forms: means hidden");
    expect(lines).toContain("T BAUTISTA BSIT 3B Day 2 / 4 Under 3 forms: means hidden");
    expect(text).toContain("Explains the lessons clearly.");
    expect(text).toContain("Salamat sir");
    expect(text).not.toMatch(/MUST NOT APPEAR|Student S\d|300000\d/);
  });
});
