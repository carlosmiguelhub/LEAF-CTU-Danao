import "server-only";
import { z } from "zod";
import { hashBirthdate, readPepper } from "@/lib/auth/birthdate";
import { db } from "@/lib/db/server";
import { fetchAll } from "@/lib/db/fetch-all";
import { reportName } from "@/modules/sast/scoring";
import { KINDS, KIND_KEYS, type KindKey } from "./kinds";
import { type Answers, type Question, type Reference, resolve } from "./resolve";
import { MAX_ROWS, validateRows } from "./validate";

/** What the browser sends: the rows it read, as text. Everything is checked again here. */
export const importInput = z.object({
  kind: z.enum(KIND_KEYS),
  semesterId: z.number().int().positive(),
  fileName: z.string().trim().min(1).max(200),
  rows: z
    .array(z.object({ row: z.number().int().min(2), cells: z.record(z.string(), z.string().max(500)) }))
    .min(1)
    .max(MAX_ROWS),
  answers: z.record(z.string(), z.union([z.number().int().positive(), z.literal("new")])).default({}),
});
export type ImportInput = z.input<typeof importInput>;

export type RowError = { row: number; messages: string[] };

export type CheckResult = {
  /** Rows that will not be imported, with why. Spreadsheet row numbers. */
  errors: RowError[];
  questions: Question[];
  /** Rows that will be written if published now. */
  ready: number;
  total: number;
};

export type PublishResult =
  { ok: true; report: Record<string, unknown> } | { ok: false; message: string; check?: CheckResult };

async function loadReference(kind: KindKey): Promise<Reference> {
  const client = db();
  const [colleges, programs] = await Promise.all([
    fetchAll((a, b) => client.from("colleges").select("id, code").order("id").range(a, b), "colleges"),
    fetchAll((a, b) => client.from("programs").select("id, code, college_id").order("id").range(a, b), "programs"),
  ]);
  const code = new Map(colleges.map((c) => [c.id as number, c.code as string]));
  const needInstructors = kind === "instructors" || kind === "classes";
  const needSubjects = kind === "subjects" || kind === "classes";
  const [instructors, subjects] = await Promise.all([
    needInstructors
      ? fetchAll(
          (a, b) =>
            client
              .from("instructors")
              .select("id, college_id, last_name, first_name, middle_initial")
              .order("id")
              .range(a, b),
          "instructors",
        )
      : [],
    needSubjects
      ? fetchAll(
          (a, b) => client.from("subjects").select("id, college_id, course_code, title").order("id").range(a, b),
          "subjects",
        )
      : [],
  ]);
  return {
    colleges: colleges.map((c) => ({ id: c.id, code: c.code })),
    programs: programs.map((p) => ({ id: p.id, code: p.code, collegeId: p.college_id })),
    instructors: instructors.map((i) => ({
      id: i.id,
      collegeId: i.college_id,
      lastName: i.last_name,
      firstName: i.first_name,
      label: `${reportName(i)} (${code.get(i.college_id) ?? "?"})`,
    })),
    subjects: subjects.map((s) => ({
      id: s.id,
      collegeId: s.college_id,
      courseCode: s.course_code,
      title: s.title,
      label: `${s.course_code} ${s.title} (${code.get(s.college_id) ?? "?"})`,
    })),
  };
}

function hasher() {
  const pepper = readPepper();
  return pepper ? (iso: string) => hashBirthdate(iso, pepper) : null;
}

function merge(target: Map<number, string[]>, row: number, message: string) {
  const list = target.get(row) ?? [];
  if (!list.includes(message)) list.push(message);
  target.set(row, list);
}

/** Validation + resolution, shared by check and publish. */
async function prepare(input: z.output<typeof importInput>, actor: string) {
  // Only the kind's own columns, each present (a missing one reads as empty, like a blank cell).
  const columns = KINDS[input.kind].columns.map((c) => c.key);
  const rows = input.rows.map((r) => ({
    row: r.row,
    cells: Object.fromEntries(columns.map((k) => [k, r.cells[k] ?? ""])),
  }));
  const checked = validateRows(input.kind, rows);
  const errors = new Map<number, string[]>();
  for (const r of checked.rows) if (!r.ok) for (const m of r.errors) merge(errors, r.row, m);

  const valid = checked.rows.flatMap((r) => (r.ok ? [{ row: r.row, data: r.data }] : []));
  const answers: Answers = Object.fromEntries(Object.entries(input.answers).map(([k, v]) => [Number(k), v]));
  const res = resolve(input.kind, valid, await loadReference(input.kind), answers, hasher());
  for (const e of res.errors) merge(errors, e.row, e.message);

  // Irregular class lists are matched to students and classes in SQL: ask it, without writing.
  if (input.kind === "enrolments" && res.payload.length) {
    const { data, error } = await db().rpc("import_enrolments", {
      p_semester: input.semesterId,
      p_file: input.fileName,
      p_actor: actor,
      p_rows: res.payload,
      p_skipped: 0,
      p_commit: false,
    });
    if (error) throw new Error(`import_enrolments check: ${error.message}`);
    for (const e of (data as { errors: { row: number; message: string }[] }).errors) merge(errors, e.row, e.message);
  }

  const result: CheckResult = {
    errors: [...errors].sort(([a], [b]) => a - b).map(([row, messages]) => ({ row, messages })),
    questions: res.questions,
    ready: res.payload.length - (input.kind === "enrolments" ? countRowsIn(errors, res.payload) : 0),
    total: input.rows.length,
  };
  return { result, payload: res.payload };
}

const countRowsIn = (errors: Map<number, string[]>, payload: Record<string, unknown>[]) =>
  payload.filter((p) => errors.has(p.row as number)).length;

/** The review step: what would happen, without writing anything. */
export async function checkImport(raw: ImportInput, actor: string): Promise<CheckResult> {
  return (await prepare(importInput.parse(raw), actor)).result;
}

/** Writes the valid rows in one transaction. Refuses while any "same one?" question is unanswered. */
export async function publishImport(raw: ImportInput, actor: string): Promise<PublishResult> {
  const input = importInput.parse(raw);
  const { result, payload } = await prepare(input, actor);
  if (result.questions.length) {
    return { ok: false, message: "Answer every “same one?” question first.", check: result };
  }
  if (payload.length === 0) return { ok: false, message: "No rows can be imported.", check: result };

  const fn = `import_${input.kind}`;
  const { data, error } = await db().rpc(fn, {
    p_semester: input.semesterId,
    p_file: input.fileName,
    p_actor: actor,
    p_rows: payload,
    // Rows left out before the SQL call; import_enrolments adds the ones it can't match itself.
    p_skipped: result.total - payload.length,
    ...(input.kind === "enrolments" ? { p_commit: true } : {}),
  });
  if (error) return { ok: false, message: `The import was not saved: ${error.message}` };
  return { ok: true, report: data as Record<string, unknown> };
}
