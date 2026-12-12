import { describe, expect, it } from "vitest";
import { progress } from "@/modules/forms/summary";
import { SAO_NAV } from "@/components/sao/nav";
import {
  ABOUT,
  FACTS,
  FEATURES,
  PART_GUIDE,
  PEOPLE,
  SAMPLE_FORMS,
  SAO_FEATURES,
  SAO_SIGN_IN,
  STEPS,
  STUDENT_SIGN_IN,
  faq,
} from "./content";
import { type LandingPeriod, periodView } from "./period";

const NOW = new Date("2026-12-12T04:00:00Z");
const open: LandingPeriod = {
  label: "First Semester, SY 2026-2027",
  opensAt: "2026-12-01T00:00:00Z",
  closesAt: "2026-12-20T15:59:00Z",
  started: true,
};

describe("periodView", () => {
  it("open: the semester and the closing time in Manila", () => {
    const v = periodView(open, NOW);
    expect(v).toMatchObject({ state: "open", title: open.label, detail: "Closes on Dec 20, 2026, 11:59 PM." });
    expect(v.deadline).toContain("Dec 20, 2026, 11:59 PM, Philippine time");
  });

  it("open with no closing date never invents one", () => {
    const v = periodView({ ...open, closesAt: null }, NOW);
    expect(v.state).toBe("open");
    expect(v.detail + v.deadline).not.toMatch(/\d{4}/);
  });

  it("opened by the SAO, but its start date hasn't come", () => {
    const v = periodView({ ...open, opensAt: "2026-12-15T00:00:00Z", started: false }, NOW);
    expect(v).toMatchObject({ state: "soon", detail: "Opens on Dec 15, 2026, 8:00 AM." });
  });

  it("no period, or past its closing time before the nightly job runs: closed", () => {
    expect(periodView(null, NOW).state).toBe("closed");
    expect(periodView({ ...open, closesAt: "2026-12-12T03:59:00Z" }, NOW).state).toBe("closed");
  });

  it("the database can't be read: claims neither open nor closed", () => {
    const v = periodView(undefined, NOW);
    expect(v.state).toBe("unknown");
    expect(v.status).not.toMatch(/open|closed/i);
  });
});

describe("the landing page's words", () => {
  const views = [open, { ...open, closesAt: null }, { ...open, started: false }, null, undefined].map((p) =>
    periodView(p, NOW),
  );
  const text = JSON.stringify([
    ABOUT,
    PEOPLE,
    FACTS,
    PART_GUIDE,
    SAO_FEATURES.map((f) => f.body),
    STUDENT_SIGN_IN.label,
    SAO_SIGN_IN.label,
    STEPS,
    FEATURES,
    views,
    views.map((v) => faq(v.deadline)),
  ]);

  it.each([
    [/anonym/i, "answers are confidential, not anonymous (DECISIONS 33)"],
    [/\bAY\b|academic year/i, "LEAF writes SY"],
    [/\bpending\b/i, "a form is Not started, In progress or Done"],
    [/\blog ?in\b/i, "LEAF says sign in"],
    [/\bVS\b|O \/ /, "the letter codes are for SAO reports; students tap 5 to 1"],
    [/clearance/i, "the receipt isn't promised as a clearance requirement"],
    [/attendance|excused|leave request/i, "left over from the mobile reference, which is for another app"],
  ])("never uses %s", (word) => {
    expect(text).not.toMatch(word);
  });

  it("the two sign-ins say who they are for", () => {
    expect([STUDENT_SIGN_IN, SAO_SIGN_IN]).toEqual([
      { href: "/login", label: "Student sign in" },
      { href: "/admin/login", label: "SAO sign in" },
    ]);
  });

  it("the form in numbers matches the questionnaire", () => {
    expect(FACTS.map((f) => f.value)).toEqual(["30", "3", "1 to 5", "3 min"]);
    expect(PART_GUIDE.map((p) => p.name)).toEqual([
      "Part I · Management",
      "Part II · Performance",
      "Part III · Personality",
    ]);
  });

  it("every SAO feature is a page in the SAO's menu", () => {
    for (const f of SAO_FEATURES) expect(SAO_NAV.map((n) => n.href)).toContain(f.href);
  });

  it("the sample screen adds up and shows all three statuses", () => {
    expect(progress(SAMPLE_FORMS)).toMatchObject({ done: 3, total: 5, minutesLeft: 6 });
    expect(new Set(SAMPLE_FORMS.map((c) => c.status))).toEqual(new Set(["done", "in_progress", "not_started"]));
  });
});
