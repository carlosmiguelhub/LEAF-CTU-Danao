import { extractText, getDocumentProxy } from "unpdf";
import { describe, expect, it } from "vitest";
import { paginateReport } from "@/modules/results/report";
import type { InstructorRow } from "@/modules/results/table";
import { resultFromTotals } from "@/modules/sast/aggregate";
import { nameSize, renderCollegeReport } from "./college-pdf";
import { fileSlug, pdfText } from "./text";

describe("pdfText", () => {
  it("keeps what the PDF fonts print, drops emoji, marks the rest", () => {
    expect(pdfText("Salamat sir 😊👍🏽 “great” — PEÑA, José")).toBe("Salamat sir “great” — PEÑA, José");
    expect(pdfText("Спасибо 谢谢")).toBe("??????? ??");
    expect(pdfText("line one\r\nline two\tend")).toBe("line one\nline two end");
  });

  it("makes safe file names", () => {
    expect(fileSlug("PEÑA, José · First Semester, SY 2026-2027")).toBe("PENA-Jose-First-Semester-SY-2026-2027");
  });
});

const row = (i: number, name = `INSTRUCTOR ${String(i).padStart(3, "0")}, TEST`): InstructorRow => ({
  instructorId: i,
  name,
  rank: null,
  collegeId: 1,
  collegeCode: "COT",
  collegeName: "College of Technology",
  programIds: [],
  result: resultFromTotals(
    [1, 2, 3].map((p) => ({ part: p as 1 | 2 | 3, forms: 3, sum: 90 + ((i * p) % 60), answers: 30 })),
  ),
});

async function pagesOf(rows: InstructorRow[]) {
  const buf = await renderCollegeReport({
    college: { code: "COT", name: "College of Technology" },
    semester: "2026-2027 (1st Semester)",
    rows,
    generated: "now",
  });
  const { text } = await extractText(await getDocumentProxy(new Uint8Array(buf)), { mergePages: false });
  return (text as string[]).map((t) => t.split("\n"));
}

/** Row numbers printed on a page, in order. */
const numbers = (lines: string[]) =>
  lines
    .map((l) => /^(\d+) INSTRUCTOR \d+, TEST /.exec(l)?.[1])
    .filter(Boolean)
    .map(Number);

describe("college report PDF layout", () => {
  it("prints exactly the pages paginateReport plans: 56 rows on page 1, signature with the last rows", async () => {
    for (const n of [56, 130]) {
      const rows = Array.from({ length: n }, (_, i) => row(i + 1));
      const plan = paginateReport(n);
      const pages = await pagesOf(rows);
      expect(pages, `${n} rows`).toHaveLength(plan.length);
      pages.forEach((lines, i) => {
        const p = plan[i]!;
        expect(numbers(lines), `${n} rows, page ${i + 1}`).toEqual(
          Array.from({ length: p.end - p.start }, (_, k) => p.start + k + 1),
        );
        expect(lines.includes("Prepared by:"), `${n} rows, page ${i + 1}`).toBe(p.signature);
        expect(lines.at(-1)).toMatch(new RegExp(`Page ${i + 1} of ${plan.length}$`));
      });
      expect(numbers(pages[0]!).length).toBe(n === 56 ? 53 : 56);
    }
  }, 30_000);

  it("has the SAO's letterhead, title and column headings (docs/templates)", async () => {
    const [page] = await pagesOf([row(1)]);
    const text = page!.join("\n");
    for (const line of [
      "CEBU TECHNOLOGICAL UNIVERSITY",
      "STUDENT AFFAIRS OFFICE",
      "COLLEGE OF TECHNOLOGY",
      "CONSOLIDATED REPORT",
      "2026-2027 (1st Semester)",
      "Names of Instructors",
    ]) {
      expect(text).toContain(line);
    }
    expect(text).toMatch(/Ref\.\s+No\./);
  });

  it("shrinks long names, and cuts a name that still doesn't fit, so the row heights hold", async () => {
    expect(nameSize("DELA CRUZ, ANA M.")).toBe(8);
    expect(nameSize("DELA CRUZ-VILLANUEVA, MARIA CRISTINA A.")).toBeLessThan(8);
    expect(nameSize("X".repeat(200))).toBe(6);
    const fits = "DELA CRUZ-VILLANUEVA, MARIA CRISTINA A.";
    const long = "DELA CRUZ-VILLANUEVA Y MONTEMAYOR, MARIA CRISTINA ESPERANZA A.";
    const pages = await pagesOf([...Array.from({ length: 46 }, (_, i) => row(i + 1)), row(47, fits), row(48, long)]);
    expect(pages).toHaveLength(1);
    expect(pages[0]!.some((l) => l.startsWith(`2 ${fits} `))).toBe(true);
    const printed = pages[0]!.find((l) => l.startsWith("1 DELA CRUZ"))!;
    expect(printed).toMatch(/^1 DELA CRUZ-VILLANUEVA Y MONTEMAYOR, MARIA.*… \d\.\d\d /);
    expect(printed).not.toContain("ESPERANZA A.");
  });
});
