import * as XLSX from "xlsx";
import { excelSerialToIso } from "./cells";

/** Largest file the browser will read. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const ACCEPT = ".csv,.xlsx,.xls";

/**
 * The text of one cell. Date cells become YYYY-MM-DD (never a locale format like 3/14/05); numbers keep their
 * displayed text, so an ID formatted 0000000 keeps its leading zeros.
 */
function cellText(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.v === undefined || cell.v === null) return "";
  if (cell.t === "d" && cell.v instanceof Date) {
    // SheetJS builds these dates at local midnight, so read the local parts (UTC would be a day early in Manila).
    const d = cell.v;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  if (cell.t === "n" && typeof cell.v === "number") {
    if (cell.z && XLSX.SSF.is_date(cell.z)) return excelSerialToIso(cell.v) ?? String(cell.v);
    return cell.w ?? String(cell.v);
  }
  if (cell.t === "b") return cell.v ? "TRUE" : "FALSE";
  return String(cell.w ?? cell.v);
}

/**
 * The first sheet of a CSV or Excel file as rows of cell text (row 0 = headers). Runs in the browser, so the
 * file itself never leaves the SAO's computer; only the checked rows are sent.
 */
export function readTable(data: ArrayBuffer, fileName: string): string[][] {
  const wb = /\.csv$/i.test(fileName)
    ? // CSV: UTF-8 text, every value kept as typed (no guessing that "03/04/2005" is a date or 0123 a number).
      XLSX.read(new TextDecoder("utf-8").decode(data), { type: "string", raw: true })
    : // cellNF keeps each cell's number format, which is how a date cell is told apart from a number.
      XLSX.read(data, { type: "array", cellNF: true });
  const name = wb.SheetNames[0];
  const ws = name ? wb.Sheets[name] : undefined;
  if (!ws || !ws["!ref"]) return [];
  const range = XLSX.utils.decode_range(ws["!ref"]);
  const table: string[][] = [];
  for (let r = range.s.r; r <= range.e.r; r++) {
    const row: string[] = [];
    for (let c = range.s.c; c <= range.e.c; c++) row.push(cellText(ws[XLSX.utils.encode_cell({ r, c })]));
    table.push(row);
  }
  return table;
}
