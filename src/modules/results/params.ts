/**
 * /admin/results keeps its state in the URL (docs/SPEC.md > Consolidated report): period, college, program,
 * everyone or flagged only, order, name search and page. /admin/reports reads period and college the same way.
 */

export const RESULTS_SORTS = [
  { key: "name", label: "Name (A to Z)" },
  { key: "high", label: "Overall mean: high to low" },
  { key: "low", label: "Overall mean: low to high" },
] as const;

export type ResultsSort = (typeof RESULTS_SORTS)[number]["key"];

export type ResultsParams = {
  period: number | null;
  college: number | null;
  program: number | null;
  flagged: boolean;
  sort: ResultsSort;
  q: string;
  page: number;
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const posInt = (v: string | undefined) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 1e9 ? n : null;
};

export function readResultsParams(sp: Record<string, string | string[] | undefined>): ResultsParams {
  const sort = first(sp.sort);
  return {
    period: posInt(first(sp.period)),
    college: posInt(first(sp.college)),
    program: posInt(first(sp.program)),
    flagged: first(sp.show) === "flagged",
    sort: RESULTS_SORTS.some((s) => s.key === sort) ? (sort as ResultsSort) : "name",
    q: (first(sp.q) ?? "").trim().slice(0, 80),
    page: posInt(first(sp.page)) ?? 1,
  };
}

/** The URL for these params with some changed. Filters reset the page unless the page is what changes. */
export function resultsHref(p: ResultsParams, change: Partial<ResultsParams> = {}, base = "/admin/results") {
  const next = { ...p, page: "page" in change ? p.page : 1, ...change };
  const qs = new URLSearchParams();
  if (next.period) qs.set("period", String(next.period));
  if (next.college) qs.set("college", String(next.college));
  if (next.program) qs.set("program", String(next.program));
  if (next.flagged) qs.set("show", "flagged");
  if (next.sort !== "name") qs.set("sort", next.sort);
  if (next.q) qs.set("q", next.q);
  if (next.page > 1) qs.set("page", String(next.page));
  const s = qs.toString();
  return `${base}${s ? `?${s}` : ""}`;
}

/** An instructor's page for a period. */
export const instructorHref = (periodId: number, instructorId: number) =>
  `/admin/results/${instructorId}?period=${periodId}`;
