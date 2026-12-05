/**
 * Students' Assessment Survey for Teachers (SAST), from the SAO's Google Form (docs/SPEC.md > The 30 items).
 * DRAFT until the SAO confirms the wording. Items are numbered 1-30 across the parts, as the database stores them.
 * The questionnaire_items rows in supabase/migrations must match this file word for word (instrument.test.ts checks).
 */

export const INSTRUMENT_TITLE = "Students' Assessment Survey for Teachers (SAST)";
export const INSTRUMENT_IS_DRAFT = true;

export const INTRO =
  "This survey gathers your satisfaction with your instructor's performance. Your sincere and honest opinion helps " +
  "the instructor see their strengths and weaknesses and improve the standard of instruction. Read each statement and " +
  "choose the rating that most closely describes the instructor.";

/** Each statement completes this stem. */
export const ITEM_STEM = "The Instructor / Professor…";

export type VdCode = "O" | "VS" | "S" | "F" | "U";
export type Score = 1 | 2 | 3 | 4 | 5;

/** 5..1. `short` stays at 9 characters or fewer so five ~54px buttons fit side by side on a phone. */
export const SCALE: readonly { value: Score; code: VdCode; label: string; short: string }[] = [
  { value: 5, code: "O", label: "Outstanding", short: "Outstand." },
  { value: 4, code: "VS", label: "Very Satisfactory", short: "Very Sat." },
  { value: 3, code: "S", label: "Satisfactory", short: "Satisf." },
  { value: 2, code: "F", label: "Fair", short: "Fair" },
  { value: 1, code: "U", label: "Unsatisfactory", short: "Unsatisf." },
];

export type Item = { no: number; text: string };
export type Part = { no: 1 | 2 | 3; roman: "I" | "II" | "III"; title: string; items: readonly Item[] };

const items = (from: number, texts: string[]): Item[] => texts.map((text, i) => ({ no: from + i, text }));

export const PARTS: readonly Part[] = [
  {
    no: 1,
    roman: "I",
    title: "Management",
    items: items(1, [
      "Comes to class on time.",
      "Attends class regularly.",
      "Orients about the University VMGO, the course and its objectives, requirements, grading system and classroom policies.",
      "Asks questions, gives challenging examinations, and requires course outputs that develop analytical/critical thinking skills.",
      "Gives and clarifies relevant assignments.",
      "Maximizes class hour for learning.",
      "Checks and returns test papers/course requirements promptly.",
      "Gives time for consultation with students to assist their concerns.",
      "Treats students fairly.",
      "Exhibits ability to regulate acceptable behavior in the classroom.",
    ]),
  },
  {
    no: 2,
    roman: "II",
    title: "Performance",
    items: items(11, [
      "Comes to class prepared.",
      "Shows mastery of the lesson.",
      "Presents lesson clearly, systematically, and substantially.",
      "Creates more learning opportunities for students' active participation by providing interactive/collaborative activities.",
      "Facilitates learning with the application of appropriate technological tools to carry out the intended learning outcomes.",
      "Speaks the language of instruction (English or Filipino) clearly and fluently.",
      "Delivers thought-provoking questions.",
      "Knows when the students have difficulty understanding the lesson and finds ways to make it easy.",
      "Integrates values into the lesson.",
      "Inspires students' self-reliance in their quest for knowledge.",
    ]),
  },
  {
    no: 3,
    roman: "III",
    title: "Personality",
    items: items(21, [
      "Wears appropriate/smart-casual attire whether in face-to-face or online class arrangements.",
      "Exhibits pleasant disposition.",
      "Elicits positive reactions from students.",
      "Establishes harmonious relationship with students.",
      "Is professional in dealing with students.",
      "Uses appropriate language.",
      "Exhibits leniency in making decisions to accommodate students' issues and concerns.",
      "Shows the ability to facilitate students' academic needs and progress.",
      "Treats every student with equal respect.",
      "Entertains feedback and accepts constructive criticism from students.",
    ]),
  },
];

export const ITEMS: readonly Item[] = PARTS.flatMap((p) => p.items);
export const ITEM_COUNT = ITEMS.length;
export const COMMENT_MAX = 2000;

/** The part an item number belongs to. */
export function partOf(itemNo: number): Part {
  const part = PARTS.find((p) => p.items.some((i) => i.no === itemNo));
  if (!part) throw new Error(`no item ${itemNo}`);
  return part;
}
