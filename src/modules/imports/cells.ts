/**
 * Cleaning single spreadsheet cells. Pure, shared by the browser preview and the server re-check.
 * Spreadsheets from MIS and the colleges are typed by hand: be forgiving about spacing, case and dots,
 * strict about anything that changes meaning (IDs, dates, sections).
 */

/** Trim, collapse inner whitespace (incl. non-breaking spaces). */
export const clean = (v: unknown): string =>
  String(v ?? "")
    .replace(/[\s ]+/g, " ")
    .trim();

/** Header text -> canonical key: "Student No." -> "student_no". */
export const headerKey = (h: string): string =>
  clean(h)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

/** Case- and space-insensitive comparison key for names. */
export const nameKey = (v: string): string => clean(v).toLowerCase();

/** "b." / "B" / "Bautista" -> "B". Empty -> null. */
export function middleInitial(v: string): string | null {
  const s = clean(v).replace(/\./g, "");
  if (!s) return null;
  return s.length <= 3 && !s.includes(" ") ? s.toUpperCase() : s[0]!.toUpperCase();
}

/** "jr." -> "JR", "III" -> "III". */
export const suffix = (v: string): string | null => clean(v).replace(/\./g, "").toUpperCase() || null;

/** "it  314" -> "IT 314". */
export const courseCode = (v: string): string => clean(v).toUpperCase();

/** "IT-314" and "IT314" and "IT 314" share this key. */
export const courseKey = (v: string): string => courseCode(v).replace(/[\s-]/g, "");

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const iso = (y: number, m: number, d: number) =>
  `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function realDate(y: number, m: number, d: number): string | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? iso(y, m, d) : null;
}

/**
 * A birthdate as YYYY-MM-DD, or null if it isn't a real date. Accepts 2005-03-14, 03/14/2005 (month first,
 * as Philippine forms write it), 3-14-2005 and "March 14, 2005". Day-first dates are not guessed.
 */
export function parseDate(v: string): string | null {
  const s = clean(v);
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) return realDate(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (m) return realDate(Number(m[3]), Number(m[1]), Number(m[2]));
  m = /^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(s);
  if (m) {
    const month = MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase()) + 1;
    return month ? realDate(Number(m[3]), month, Number(m[2])) : null;
  }
  return null;
}

/** An Excel date serial (days since 1899-12-30; any time of day ignored) as YYYY-MM-DD. */
export function excelSerialToIso(serial: number): string | null {
  if (!Number.isFinite(serial) || serial < 1 || serial > 2958465) return null;
  const dt = new Date((Math.floor(serial + 1e-9) - 25569) * 86_400_000);
  return realDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export type SectionRef = { program: string; year: number; block: string; shift: "Day" | "Night" };

/**
 * "BSIT 3A", "BSIT-3A", "bsit 3 a night", "BIT-ELX 2B Day" -> program, year, block, shift.
 * Day when no shift is given. Matches the database's section code: "BSIT 3A Day".
 */
export function parseSection(v: string): SectionRef | null {
  const s = clean(v).toUpperCase();
  const m = /^([A-Z][A-Z0-9]*(?:-[A-Z][A-Z0-9]*)*)[\s-]+([1-6])[\s-]?([A-Z0-9]{1,4})(?:\s+(DAY|NIGHT|D|N))?$/.exec(s);
  if (!m) return null;
  const shift = m[4] === "NIGHT" || m[4] === "N" ? "Night" : "Day";
  return { program: m[1]!, year: Number(m[2]), block: m[3]!, shift };
}

export const sectionCode = (s: SectionRef) => `${s.program} ${s.year}${s.block} ${s.shift}`;
