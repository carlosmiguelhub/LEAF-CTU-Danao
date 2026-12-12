import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";

/**
 * The privacy notice (Republic Act 10173), shown on /privacy and at first sign-in. It describes what LEAF
 * actually does; the Stitch sample text promised things LEAF doesn't do (docs/DECISIONS.md 33).
 * The SAO and the campus Data Protection Officer should review the wording before launch.
 */
const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "What we collect",
    body: [
      "From the Registrar's list: your Student ID, name, college, section and the classes you are enrolled in. Your birthdate is kept only as a one-way code, used to check it's you at first sign-in; nobody can read it back.",
      "From you: your ratings of each instructor, an optional comment, and the date you submitted. Your password is stored the same one-way way.",
    ],
  },
  {
    title: "Who sees what",
    body: [
      "The Student Affairs Office (SAO) runs LEAF. They see who has finished their forms, so they can remind those who haven't. No screen in LEAF shows them which student gave which rating.",
      "Instructors and deans receive results per instructor: averages, counts and comments, without names. Comments are shown in random order. Don't write anything in a comment that identifies you.",
      "Your ratings are saved with your account so you can't rate a class twice and can finish later. That link is never shown to anyone.",
    ],
  },
  {
    title: "Why",
    body: [
      "To run the Students' Assessment Survey for Teachers (SAST) and to help instructors improve. Results are not used to grade you, and rating honestly can't affect your grades: instructors only get combined results.",
    ],
  },
  {
    title: "Your rights",
    body: [
      "Under the Data Privacy Act of 2012 you may ask what data LEAF holds about you, have mistakes corrected, and object to its use. Ask the SAO, or use Report a Problem in LEAF.",
    ],
  },
];

/** The three promises, in the same words here and on the landing page. */
export const PRIVACY_PROMISES: { icon: IconName; text: string }[] = [
  { icon: "verified_user", text: "No one is shown which student gave which rating" },
  { icon: "gavel", text: "Handled under Republic Act 10173, the Data Privacy Act" },
  { icon: "school", text: "Used only to help instructors teach better" },
];

export function PrivacyText() {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <ul className="flex flex-col gap-gutter-sm">
        {PRIVACY_PROMISES.map((p) => (
          <li key={p.text} className="flex items-center gap-gutter-md rounded-sm bg-surface-container p-gutter-md">
            <Icon name={p.icon} className="text-primary" />
            <span className="font-body text-body-md text-on-surface">{p.text}</span>
          </li>
        ))}
      </ul>
      {SECTIONS.map((s) => (
        <section key={s.title} className="flex flex-col gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-surface">{s.title}</h2>
          {s.body.map((p) => (
            <p key={p.slice(0, 20)} className="font-body text-body-md text-on-surface-variant">
              {p}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}
