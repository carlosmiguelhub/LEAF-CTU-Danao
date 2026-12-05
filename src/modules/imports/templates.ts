import { KINDS, type KindKey } from "./kinds";

const csvField = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** The CSV template for a kind: the column labels, then one example row. Opens in Excel as-is. */
export function templateCsv(kind: KindKey): string {
  const cols = KINDS[kind].columns;
  const lines = [cols.map((c) => csvField(c.label)), cols.map((c) => csvField(c.example))];
  // BOM so Excel on Windows opens it as UTF-8 (ñ in names).
  return "﻿" + lines.map((l) => l.join(",")).join("\r\n") + "\r\n";
}

export const templateFileName = (kind: KindKey) => `leaf-${kind}-template.csv`;
