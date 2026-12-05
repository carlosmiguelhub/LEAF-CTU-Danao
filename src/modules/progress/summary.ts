/**
 * Progress (docs/SPEC.md > Progress): who has finished, counted from period_progress_rows. Counts and statuses
 * only, never a score. Pure functions so the roll-ups are unit-tested; the page only renders them.
 */

/** One student's forms in one section's classes (a student with classes in two sections has two rows). */
export type ProgressRow = {
  studentId: number;
  sectionId: number;
  due: number;
  submitted: number;
  started: number;
  notMine: number;
  claimed: boolean;
};

export type RosterStatus = "not_signed_in" | "not_started" | "in_progress" | "done";

export const STATUS_LABEL: Record<RosterStatus, string> = {
  not_signed_in: "Not signed in",
  not_started: "Not started",
  in_progress: "In progress",
  done: "Done",
};

/** Done when every form still due is submitted (a student who marked every class "not my class" is done too). */
export function rosterStatus(r: Pick<ProgressRow, "due" | "submitted" | "started" | "claimed">): RosterStatus {
  if (r.submitted >= r.due) return "done";
  if (!r.claimed) return "not_signed_in";
  if (r.submitted + r.started === 0) return "not_started";
  return "in_progress";
}

export type Tally = {
  students: number;
  done: number;
  formsDue: number;
  formsSubmitted: number;
  notMine: number;
  byStatus: Record<RosterStatus, number>;
};

/** Students (each counted once, across their rows) and forms. */
export function tally(rows: readonly ProgressRow[]): Tally {
  const perStudent = new Map<number, ProgressRow>();
  for (const r of rows) {
    const s = perStudent.get(r.studentId);
    perStudent.set(
      r.studentId,
      s
        ? {
            ...s,
            due: s.due + r.due,
            submitted: s.submitted + r.submitted,
            started: s.started + r.started,
            notMine: s.notMine + r.notMine,
          }
        : r,
    );
  }
  const t: Tally = {
    students: perStudent.size,
    done: 0,
    formsDue: 0,
    formsSubmitted: 0,
    notMine: 0,
    byStatus: { not_signed_in: 0, not_started: 0, in_progress: 0, done: 0 },
  };
  for (const s of perStudent.values()) {
    const status = rosterStatus(s);
    t.byStatus[status]++;
    if (status === "done") t.done++;
    t.formsDue += s.due;
    t.formsSubmitted += s.submitted;
    t.notMine += s.notMine;
  }
  return t;
}

/** "84.2" for 842 of 1000; 0 when there is nothing to count. One decimal, half up. */
export function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part * 1000) / whole) / 10;
}

export const showPercent = (part: number, whole: number) => `${percent(part, whole).toFixed(1)}%`;

export type SectionInfo = { id: number; code: string; collegeId: number };
export type SectionProgress = SectionInfo & { tally: Tally; left: number };

/** Per section, furthest behind first: lowest share of students done, then most students left, then by code. */
export function bySection(rows: readonly ProgressRow[], sections: readonly SectionInfo[]): SectionProgress[] {
  const groups = new Map<number, ProgressRow[]>();
  for (const r of rows) groups.set(r.sectionId, [...(groups.get(r.sectionId) ?? []), r]);
  return sections
    .filter((s) => groups.has(s.id))
    .map((s) => {
      const t = tally(groups.get(s.id)!);
      return { ...s, tally: t, left: t.students - t.done };
    })
    .sort(
      (a, b) =>
        percent(a.tally.done, a.tally.students) - percent(b.tally.done, b.tally.students) ||
        b.left - a.left ||
        a.code.localeCompare(b.code, "en"),
    );
}

export type CollegeInfo = { id: number; code: string; name: string };
export type CollegeProgress = CollegeInfo & { tally: Tally };

/** Per college (of the class's section), in college-code order; colleges with no students are left out. */
export function byCollege(
  rows: readonly ProgressRow[],
  sections: readonly SectionInfo[],
  colleges: readonly CollegeInfo[],
): CollegeProgress[] {
  const collegeOf = new Map(sections.map((s) => [s.id, s.collegeId]));
  return colleges
    .map((c) => ({ ...c, tally: tally(rows.filter((r) => collegeOf.get(r.sectionId) === c.id)) }))
    .filter((c) => c.tally.students > 0)
    .sort((a, b) => a.code.localeCompare(b.code, "en"));
}

export type ReminderStudent = {
  studentId: string;
  name: string;
  sections: string[];
  left: number;
  status: RosterStatus;
};

/** The reminder list: students not done, sections A-Z then names, as CSV rows with a header. */
export function reminderRows(students: readonly ReminderStudent[]): string[][] {
  const rows = students
    .filter((s) => s.status !== "done")
    .sort(
      (a, b) => (a.sections[0] ?? "").localeCompare(b.sections[0] ?? "", "en") || a.name.localeCompare(b.name, "en"),
    )
    .map((s) => [s.studentId, s.name, s.sections.join("; "), String(s.left), STATUS_LABEL[s.status]]);
  return [["Student ID", "Name", "Section", "Forms left", "Status"], ...rows];
}

/** The link a class mayor shares: it only pre-fills the section on the sign-in page. */
export const mayorLink = (origin: string, sectionCode: string) =>
  `${origin}/login?s=${encodeURIComponent(sectionCode)}`;
