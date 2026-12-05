/** /admin/progress keeps its state in the URL: period, college filter, view, and the open section roster. */
export type ProgressParams = {
  period: number | null;
  college: number | null;
  view: "sections" | "instructors";
  section: number | null;
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const posInt = (v: string | undefined) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 1e9 ? n : null;
};

export function readProgressParams(sp: Record<string, string | string[] | undefined>): ProgressParams {
  return {
    period: posInt(first(sp.period)),
    college: posInt(first(sp.college)),
    view: first(sp.view) === "instructors" ? "instructors" : "sections",
    section: posInt(first(sp.section)),
  };
}

export function progressHref(p: ProgressParams, change: Partial<ProgressParams> = {}, base = "/admin/progress") {
  const next = { ...p, ...change };
  const qs = new URLSearchParams();
  if (next.period) qs.set("period", String(next.period));
  if (next.college) qs.set("college", String(next.college));
  if (next.view !== "sections") qs.set("view", next.view);
  if (next.section) qs.set("section", String(next.section));
  const s = qs.toString();
  return `${base}${s ? `?${s}` : ""}`;
}
