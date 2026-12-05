import { pageOf, searchTerm } from "./forms";

/** Records keeps all its state in the URL: tab, search, filters, page, and which drawer is open. */

export const TABS = [
  { key: "instructors", label: "Instructors", noun: "instructors" },
  { key: "students", label: "Students", noun: "students" },
  { key: "subjects", label: "Subjects", noun: "subjects" },
  { key: "colleges", label: "Colleges & Programs", noun: "colleges" },
  { key: "classes", label: "Classes", noun: "classes" },
] as const;

export type Tab = (typeof TABS)[number]["key"];

export type RecordsParams = {
  tab: Tab;
  q: string;
  college: number | null;
  semester: number | null;
  page: number;
  /** "new", a record id, or "program:<id>" / "program:new" on the colleges tab. */
  edit: string | null;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const posInt = (v: string | undefined) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export function readParams(sp: Record<string, string | string[] | undefined>): RecordsParams {
  const tab = one(sp.tab);
  const edit = one(sp.edit);
  return {
    tab: TABS.some((t) => t.key === tab) ? (tab as Tab) : "instructors",
    q: searchTerm(one(sp.q)),
    college: posInt(one(sp.college)),
    semester: posInt(one(sp.semester)),
    page: pageOf(one(sp.page)),
    edit: edit && /^(new|\d{1,9}|(program|college):(new|\d{1,9}))$/.test(edit) ? edit : null,
  };
}

/** The Records URL for these params, with changes. Changing tab, search or filters goes back to page 1. */
export function recordsHref(p: RecordsParams, change: Partial<RecordsParams> = {}): string {
  const resetPage = ["tab", "q", "college", "semester"].some((k) => k in change);
  const next = { ...p, ...(resetPage ? { page: 1 } : {}), ...change };
  if (change.tab && change.tab !== p.tab) Object.assign(next, { q: "", college: null, edit: null, page: 1 });
  const qs = new URLSearchParams();
  qs.set("tab", next.tab);
  if (next.q) qs.set("q", next.q);
  if (next.college) qs.set("college", String(next.college));
  if (next.semester) qs.set("semester", String(next.semester));
  if (next.page > 1) qs.set("page", String(next.page));
  if (next.edit) qs.set("edit", next.edit);
  return `/admin/records?${qs.toString()}`;
}

/** Where an action may send the SAO back to: only a Records URL (never an outside link). */
export function safeBack(v: unknown): string {
  const s = String(v ?? "");
  return /^\/admin\/records(\?[\w=&%.+-]*)?$/.test(s) ? s : "/admin/records";
}

/** The same Records URL with the drawer closed. */
export function withoutEdit(href: string): string {
  const [path, query = ""] = safeBack(href).split("?");
  const qs = new URLSearchParams(query);
  qs.delete("edit");
  const rest = qs.toString();
  return rest ? `${path}?${rest}` : path!;
}

/** The open drawer: "new", a record id, or null (none, or not for this kind of record). */
export function drawerTarget(edit: string | null, prefix = ""): "new" | number | null {
  if (!edit || !edit.startsWith(prefix)) return null;
  const rest = edit.slice(prefix.length);
  if (rest === "new") return "new";
  return /^\d{1,9}$/.test(rest) ? Number(rest) : null;
}
