import { toCsv } from "@/lib/csv";
import { KINDS, type KindKey } from "./kinds";

/** The CSV template for a kind: the column labels, then one example row. Opens in Excel as-is. */
export function templateCsv(kind: KindKey): string {
  const cols = KINDS[kind].columns;
  return toCsv([cols.map((c) => c.label), cols.map((c) => c.example)]);
}

export const templateFileName = (kind: KindKey) => `leaf-${kind}-template.csv`;
