/**
 * CSV that Excel opens as-is: a BOM so it reads UTF-8 (ñ in names), CRLF lines, quoted where needed.
 * A cell starting with = + - @ gets a leading ' so a crafted name can't run as a spreadsheet formula.
 */
export function csvField(v: string | number): string {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: readonly (readonly (string | number)[])[]): string {
  return "\uFEFF" + rows.map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n";
}
