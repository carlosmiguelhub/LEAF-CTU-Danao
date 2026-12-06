/**
 * Audit lines in words, for the dashboard's recent activity and Settings > Audit log. The log itself keeps the
 * dotted action names; unknown ones are shown as they are.
 */

const WORDS: Record<string, string> = {
  "admin.create": "added an SAO account",
  "admin.reset": "reset an SAO account's password and 2FA",
  "admin.remove": "removed an SAO account",
  "admin.update": "changed their SAO profile",
  "admin.password_change": "changed their SAO password",
  "admin.password_chosen": "chose their own password",
  "admin.2fa_enrolled": "set up 2FA",
  "admin.sign_in": "signed in",
  "admin.sign_in_refused": "was refused sign-in",
  "admin.sign_out": "signed out",
  "period.create": "created an evaluation period",
  "period.update": "changed an evaluation period",
  "period.open": "opened an evaluation period",
  "period.close": "closed an evaluation period",
  "period.cancel": "cancelled an evaluation period",
  "semester.set_current": "set the current semester",
  "import.instructors": "imported instructors",
  "import.subjects": "imported subjects",
  "import.classes": "imported classes",
  "import.students": "imported students",
  "import.enrolments": "imported enrolments",
  "instructor.create": "added an instructor",
  "instructor.update": "edited an instructor",
  "instructor.delete": "deleted an instructor",
  "subject.create": "added a subject",
  "subject.update": "edited a subject",
  "subject.delete": "deleted a subject",
  "student.create": "added a student",
  "student.update": "edited a student",
  "student.delete": "deleted a student",
  "student.reset_sign_in": "reset a student's sign-in",
  "student.claim": "activated their account",
  "student.password_reset": "reset their password",
  "student.password_change": "changed their password",
  "college.create": "added a college",
  "college.update": "edited a college",
  "college.delete": "deleted a college",
  "program.create": "added a program",
  "program.update": "edited a program",
  "program.delete": "deleted a program",
  "class.create": "added a class",
  "class.delete": "deleted a class",
  "response.void": "voided a submitted form",
  "problem.solve": "marked a problem report solved",
  "problem.reopen": "opened a problem report again",
  "progress.export": "exported the reminder list",
  "setting.change": "changed a setting",
  "results.export": "exported results",
  "report.download": "downloaded a report",
  "receipt.check": "checked a completion receipt",
  "notify.remind": "sent students a reminder",
};

export const describeAction = (action: string) => WORDS[action] ?? action;

/** Who did it: an SAO's name, the scheduled job, a student (never named here), or the raw actor. */
export function describeActor(actor: string, admins: ReadonlyMap<string, string>): string {
  if (actor === "system") return "LEAF (scheduled)";
  if (actor === "e2e") return "Test run";
  if (actor.startsWith("student:")) return "A student";
  return admins.get(actor) ?? "Former SAO account";
}

/** The action prefixes the audit log can be filtered by. */
export const AUDIT_AREAS = [
  { key: "admin", label: "SAO accounts and sign-ins" },
  { key: "period", label: "Evaluation periods" },
  { key: "import", label: "Imports" },
  { key: "records", label: "Records" },
  { key: "student", label: "Student accounts" },
  { key: "problem", label: "Problem reports" },
  { key: "export", label: "Exports and downloads" },
  { key: "setting", label: "Settings" },
] as const;

export type AuditArea = (typeof AUDIT_AREAS)[number]["key"];

/** Action LIKE patterns for an area. */
export function areaPatterns(area: AuditArea): string[] {
  switch (area) {
    case "records":
      return ["instructor.%", "subject.%", "college.%", "program.%", "class.%", "response.%", "semester.%"];
    case "export":
      return ["progress.export", "results.export", "report.%", "notify.%"];
    case "student":
      return ["student.%", "receipt.%"];
    default:
      return [`${area}.%`];
  }
}
