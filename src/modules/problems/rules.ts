import { z } from "zod";
import { searchTerm } from "@/modules/records/forms";

/** What a problem report is about (report_a_problem design). Stored as the key; shown as the label. */
export const PROBLEM_CATEGORIES = [
  { key: "missing_class", label: "Missing or wrong subject in my list" },
  { key: "wrong_instructor", label: "Wrong instructor for a subject" },
  { key: "progress", label: "My progress isn't updating" },
  { key: "sign_in", label: "Can't sign in or activate" },
  { key: "app", label: "App or offline saving problem" },
  { key: "other", label: "Something else" },
] as const;

export type ProblemCategory = (typeof PROBLEM_CATEGORIES)[number]["key"];

export const categoryLabel = (key: string | null) =>
  PROBLEM_CATEGORIES.find((c) => c.key === key)?.label ?? "Not given";

/** The page a report came from: a LEAF path only (never an outside link), at most 200 characters. */
export function safePage(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  if (!/^\/(?!\/)[\w\-./?=&%~]*$/.test(s) || s.startsWith("/report")) return "/";
  return s.slice(0, 200);
}

export const PROBLEM_MESSAGE_MAX = 1000;

/** The Report a problem form. The Student ID is asked only on the signed-out pages, and is optional there. */
export const problemSchema = z.object({
  category: z.enum(PROBLEM_CATEGORIES.map((c) => c.key) as [ProblemCategory, ...ProblemCategory[]], {
    error: "Choose what the problem is about.",
  }),
  message: z
    .string()
    .trim()
    .min(1, { error: "Tell the SAO what happened." })
    .max(PROBLEM_MESSAGE_MAX, { error: `Keep it under ${PROBLEM_MESSAGE_MAX.toLocaleString()} characters.` }),
  student_id: z
    .string()
    .trim()
    .regex(/^(\d{7})?$/, { error: "A Student ID has 7 digits (or leave it empty)." })
    .optional(),
});

/** /admin/problem-reports keeps its state in the URL: which reports, search, page, and the open one. */
export type ProblemParams = { show: "new" | "solved" | "all"; q: string; page: number; view: number | null };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const posInt = (v: string | undefined) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 && n < 1e9 ? n : null;
};

export function readProblemParams(sp: Record<string, string | string[] | undefined>): ProblemParams {
  const show = first(sp.show);
  return {
    show: show === "solved" || show === "all" ? show : "new",
    q: searchTerm(first(sp.q)),
    page: posInt(first(sp.page)) ?? 1,
    view: posInt(first(sp.view)),
  };
}

export function problemsHref(p: ProblemParams, change: Partial<ProblemParams> = {}): string {
  const next = { ...p, ...("show" in change || "q" in change ? { page: 1 } : {}), ...change };
  const qs = new URLSearchParams();
  if (next.show !== "new") qs.set("show", next.show);
  if (next.q) qs.set("q", next.q);
  if (next.page > 1) qs.set("page", String(next.page));
  if (next.view) qs.set("view", String(next.view));
  const s = qs.toString();
  return `/admin/problem-reports${s ? `?${s}` : ""}`;
}
