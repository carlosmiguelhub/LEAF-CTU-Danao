import { courseKey, nameKey, sectionCode } from "./cells";
import type { ClassRow, EnrolmentRow, InstructorRow, KindKey, StudentRow, SubjectRow } from "./kinds";
import { type ExistingInstructor, type ExistingSubject, type Match, matchInstructor, matchSubject } from "./similar";

/**
 * Valid rows + what the database already holds -> what to write, row errors, and "same one?" questions.
 * Pure: the server fetches the reference lists, calls this, then hands `payload` to the import_* SQL function.
 */

export type Reference = {
  colleges: { id: number; code: string }[];
  programs: { id: number; code: string; collegeId: number }[];
  instructors: ExistingInstructor[];
  subjects: ExistingSubject[];
};

export type Question = {
  row: number;
  /** What the file says, e.g. "DELACRUZ, JUAN (COT)". */
  incoming: string;
  candidates: { id: number; label: string }[];
};

/** The SAO's answers, by spreadsheet row: an existing id ("same one") or "new". */
export type Answers = Record<number, number | "new">;

export type Resolution = {
  errors: { row: number; message: string }[];
  questions: Question[];
  /** Rows for the SQL function, in file order. */
  payload: Record<string, unknown>[];
};

type Valid<T> = { row: number; data: T };

const byCode = <T extends { code: string }>(list: T[]) => new Map(list.map((x) => [x.code.toUpperCase(), x]));

/** Applies an answer to a "same one?" match, or asks. */
function decide(
  row: number,
  match: Match,
  answers: Answers,
  incoming: string,
  out: Resolution,
): number | null | undefined {
  if (match.kind === "exact") return match.id;
  if (match.kind === "new") return null;
  const answer = answers[row];
  if (answer === "new") return null;
  if (typeof answer === "number" && match.candidates.some((c) => c.id === answer)) return answer;
  out.questions.push({ row, incoming, candidates: match.candidates });
  return undefined; // unanswered: left out until the SAO decides
}

export function resolveInstructors(rows: Valid<InstructorRow>[], ref: Reference, answers: Answers): Resolution {
  const out: Resolution = { errors: [], questions: [], payload: [] };
  const colleges = byCode(ref.colleges);
  for (const { row, data } of rows) {
    const college = colleges.get(data.college);
    if (!college) {
      out.errors.push({ row, message: `Unknown college ${data.college}` });
      continue;
    }
    const match = matchInstructor(
      { collegeId: college.id, lastName: data.last_name, firstName: data.first_name },
      ref.instructors,
    );
    const id = decide(
      row,
      match,
      answers,
      `${data.last_name}, ${data.first_name} (${data.college})`.toUpperCase(),
      out,
    );
    if (id === undefined) continue;
    out.payload.push({ id, college_id: college.id, ...data });
  }
  return out;
}

export function resolveSubjects(rows: Valid<SubjectRow>[], ref: Reference, answers: Answers): Resolution {
  const out: Resolution = { errors: [], questions: [], payload: [] };
  const colleges = byCode(ref.colleges);
  for (const { row, data } of rows) {
    const college = colleges.get(data.college);
    if (!college) {
      out.errors.push({ row, message: `Unknown college ${data.college}` });
      continue;
    }
    const match = matchSubject(
      { collegeId: college.id, courseCode: data.course_code, title: data.title },
      ref.subjects,
    );
    const id = decide(row, match, answers, `${data.course_code} ${data.title} (${data.college})`, out);
    if (id === undefined) continue;
    out.payload.push({
      id,
      college_id: college.id,
      course_code: data.course_code,
      title: data.title,
      units: data.units,
    });
  }
  return out;
}

export function resolveClasses(rows: Valid<ClassRow>[], ref: Reference): Resolution {
  const out: Resolution = { errors: [], questions: [], payload: [] };
  const colleges = byCode(ref.colleges);
  const programs = byCode(ref.programs);
  const collegeCode = new Map(ref.colleges.map((c) => [c.id, c.code]));
  for (const { row, data } of rows) {
    const program = programs.get(data.section.program);
    if (!program) {
      out.errors.push({ row, message: `Unknown program ${data.section.program} (add it in Records first)` });
      continue;
    }
    const subjectCollege = data.subject_college ? colleges.get(data.subject_college) : { id: program.collegeId };
    if (!subjectCollege) {
      out.errors.push({ row, message: `Unknown college ${data.subject_college}` });
      continue;
    }
    const key = courseKey(data.course_code);
    const subject = ref.subjects.find((s) => s.collegeId === subjectCollege.id && courseKey(s.courseCode) === key);
    if (!subject) {
      const where = collegeCode.get(subjectCollege.id) ?? "";
      out.errors.push({
        row,
        message: `No subject ${data.course_code} in ${where}. Import subjects first${data.subject_college ? "" : ", or fill in Subject college"}.`,
      });
      continue;
    }
    const instructorCollege = data.instructor_college ? colleges.get(data.instructor_college) : null;
    if (data.instructor_college && !instructorCollege) {
      out.errors.push({ row, message: `Unknown college ${data.instructor_college}` });
      continue;
    }
    const last = nameKey(data.instructor_last_name);
    const first = nameKey(data.instructor_first_name);
    const found = ref.instructors.filter(
      (i) =>
        nameKey(i.lastName) === last &&
        nameKey(i.firstName) === first &&
        (!instructorCollege || i.collegeId === instructorCollege.id),
    );
    const name = `${data.instructor_last_name}, ${data.instructor_first_name}`;
    if (found.length === 0) {
      out.errors.push({ row, message: `No instructor ${name}. Import instructors first, or check the spelling.` });
      continue;
    }
    if (found.length > 1) {
      out.errors.push({ row, message: `${found.length} instructors are named ${name}: fill in Instructor college.` });
      continue;
    }
    out.payload.push({
      program_id: program.id,
      year_level: data.section.year,
      block: data.section.block,
      shift: data.section.shift,
      subject_id: subject.id,
      instructor_id: found[0]!.id,
    });
  }
  return out;
}

/** hash: the server's birthdate HMAC; null when BIRTHDATE_PEPPER isn't set (rows with birthdates then fail). */
export function resolveStudents(
  rows: Valid<StudentRow>[],
  ref: Reference,
  hash: ((iso: string) => string) | null,
): Resolution {
  const out: Resolution = { errors: [], questions: [], payload: [] };
  const programs = byCode(ref.programs);
  for (const { row, data } of rows) {
    const code = data.section?.program ?? data.program!;
    const program = programs.get(code);
    if (!program) {
      out.errors.push({ row, message: `Unknown program ${code} (add it in Records first)` });
      continue;
    }
    if (data.section && data.program && data.program !== data.section.program) {
      out.errors.push({ row, message: `Program ${data.program} doesn't match section ${sectionCode(data.section)}` });
      continue;
    }
    if (data.birthdate && !hash) {
      out.errors.push({ row, message: "Birthdates can't be saved yet: BIRTHDATE_PEPPER is not configured." });
      continue;
    }
    out.payload.push({
      student_id: data.student_id,
      last_name: data.last_name,
      first_name: data.first_name,
      middle_initial: data.middle_initial,
      suffix: data.suffix,
      birthdate_hash: data.birthdate && hash ? hash(data.birthdate) : null,
      college_id: program.collegeId,
      section: data.section
        ? {
            program_id: program.id,
            year_level: data.section.year,
            block: data.section.block,
            shift: data.section.shift,
          }
        : null,
    });
  }
  return out;
}

/** Students and classes are matched in SQL (import_enrolments); here only the program code. */
export function resolveEnrolments(rows: Valid<EnrolmentRow>[], ref: Reference): Resolution {
  const out: Resolution = { errors: [], questions: [], payload: [] };
  const programs = byCode(ref.programs);
  for (const { row, data } of rows) {
    const program = programs.get(data.section.program);
    if (!program) {
      out.errors.push({ row, message: `Unknown program ${data.section.program}` });
      continue;
    }
    out.payload.push({
      row,
      student_id: data.student_id,
      program_id: program.id,
      year_level: data.section.year,
      block: data.section.block,
      shift: data.section.shift,
      course_code: data.course_code,
      instructor_last_name: data.instructor_last_name,
    });
  }
  return out;
}

export function resolve(
  kind: KindKey,
  rows: Valid<unknown>[],
  ref: Reference,
  answers: Answers,
  hash: ((iso: string) => string) | null,
): Resolution {
  switch (kind) {
    case "instructors":
      return resolveInstructors(rows as Valid<InstructorRow>[], ref, answers);
    case "subjects":
      return resolveSubjects(rows as Valid<SubjectRow>[], ref, answers);
    case "classes":
      return resolveClasses(rows as Valid<ClassRow>[], ref);
    case "students":
      return resolveStudents(rows as Valid<StudentRow>[], ref, hash);
    case "enrolments":
      return resolveEnrolments(rows as Valid<EnrolmentRow>[], ref);
  }
}
