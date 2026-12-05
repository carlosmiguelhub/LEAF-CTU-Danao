import { clean, headerKey } from "./cells";
import { KINDS, type KindKey } from "./kinds";

/** Most rows one import takes. A whole campus student list is a few thousand. */
export const MAX_ROWS = 10_000;

/** One data row as read from the file: spreadsheet row number + text per column key. */
export type RawRow = { row: number; cells: Record<string, string> };

export type RowResult<T> =
  | { row: number; ok: true; data: T; cells: Record<string, string> }
  | { row: number; ok: false; errors: string[]; cells: Record<string, string> };

export type SheetResult<T> = {
  /** Problems with the file itself (missing columns, too many rows): nothing can be imported. */
  fileErrors: string[];
  /** Columns in the file that LEAF doesn't use. */
  ignoredColumns: string[];
  rows: RowResult<T>[];
  valid: number;
  invalid: number;
};

/** Maps the file's headers to the kind's column keys, using its aliases. */
export function mapHeaders(kind: KindKey, headers: string[]): { map: (string | null)[]; ignored: string[] } {
  const k = KINDS[kind];
  const known = new Set(k.columns.map((c) => c.key));
  const ignored: string[] = [];
  const map = headers.map((h) => {
    const key = headerKey(h);
    const target = known.has(key) ? key : k.aliases[key];
    if (!target) {
      if (clean(h)) ignored.push(clean(h));
      return null;
    }
    return target;
  });
  return { map, ignored };
}

/**
 * Header row + data rows (arrays of cell text, as read from CSV/XLSX) -> raw rows keyed by column.
 * Blank rows are skipped. Row numbers are the spreadsheet's (header = 1).
 */
export function toRawRows(kind: KindKey, table: string[][]): { rows: RawRow[]; ignored: string[]; missing: string[] } {
  const [headers = [], ...body] = table;
  const { map, ignored } = mapHeaders(kind, headers);
  const present = new Set(map.filter((m): m is string => m !== null));
  const missing = KINDS[kind].columns.filter((c) => c.required && !present.has(c.key)).map((c) => c.label);
  const rows: RawRow[] = [];
  body.forEach((cells, i) => {
    if (cells.every((c) => !clean(c))) return;
    const out: Record<string, string> = Object.fromEntries(KINDS[kind].columns.map((c) => [c.key, ""]));
    map.forEach((key, col) => {
      if (key && !clean(out[key])) out[key] = String(cells[col] ?? "");
    });
    rows.push({ row: i + 2, cells: out });
  });
  return { rows, ignored, missing };
}

/** Every row through the kind's Zod schema, then duplicates within the file. Same code on client and server. */
export function validateRows<T>(kind: KindKey, rows: RawRow[]): Omit<SheetResult<T>, "fileErrors" | "ignoredColumns"> {
  const k = KINDS[kind];
  const seen = new Map<string, number>();
  const results: RowResult<T>[] = rows.map(({ row, cells }) => {
    const parsed = k.schema.safeParse(cells);
    if (!parsed.success)
      return { row, ok: false, errors: [...new Set(parsed.error.issues.map((i) => i.message))], cells };
    const key = k.key_of(parsed.data);
    const first = seen.get(key);
    if (first !== undefined) return { row, ok: false, errors: [`Same as row ${first}`], cells };
    seen.set(key, row);
    return { row, ok: true, data: parsed.data as T, cells };
  });
  const valid = results.filter((r) => r.ok).length;
  return { rows: results, valid, invalid: results.length - valid };
}

/** The whole sheet: header checks, then rows. */
export function validateSheet<T>(kind: KindKey, table: string[][]): SheetResult<T> {
  const { rows, ignored, missing } = toRawRows(kind, table);
  const fileErrors: string[] = [];
  if (missing.length) fileErrors.push(`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`);
  if (rows.length === 0) fileErrors.push("The file has no data rows.");
  if (rows.length > MAX_ROWS) fileErrors.push(`Too many rows (${rows.length}). Split the file: at most ${MAX_ROWS}.`);
  if (fileErrors.length) return { fileErrors, ignoredColumns: ignored, rows: [], valid: 0, invalid: 0 };
  return { fileErrors, ignoredColumns: ignored, ...validateRows<T>(kind, rows) };
}
