import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/sao/Button";
import { SAO_NAV } from "@/components/sao/nav";
import { PillButton } from "@/components/student/PillButton";
import { PRIVACY_PROMISES } from "@/components/student/PrivacyText";
import { CampusSeal } from "@/components/ui/CampusSeal";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";
import { currentStudent } from "@/lib/auth/student";
import { CAMPUS_ADDRESS, SAO_EMAIL } from "@/lib/campus";
import {
  ABOUT,
  FACTS,
  FEATURES,
  PART_GUIDE,
  PEOPLE,
  SAO_FEATURES,
  SAO_SIGN_IN,
  STEPS,
  STUDENT_SIGN_IN,
  faq,
} from "@/modules/landing/content";
import { type PeriodView, periodView } from "@/modules/landing/period";
import { landingPeriod } from "@/modules/landing/server";
import { InstallPrompt } from "./_forms/InstallPrompt";
import { LandingMenu } from "./_landing/LandingMenu";
import { PhonePreview } from "./_landing/PhonePreview";
import { RatingPreview, ReceiptPreview } from "./_landing/ScreenPreviews";
import { StickySignIn } from "./_landing/StickySignIn";

export const metadata: Metadata = {
  title: { absolute: "LEAF — CTU Danao faculty evaluation" },
  description:
    "Learner Evaluation and Assessment of Faculty: where CTU Danao students rate their instructors. Confidential, on your phone.",
};

const LINKS = [
  { href: "#about", label: "What is LEAF" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "FAQ" },
];

const WIDTH = "mx-auto w-full max-w-[1200px] px-page-margin sm:px-gutter-xl";
const H2 = "font-headline text-headline-sm text-on-surface md:text-headline-md";
const FOCUS = "rounded-xs focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none";

/**
 * The public landing page (docs/plans/landing-page.md, DECISIONS 78). Signed-in students go straight to My Forms;
 * the installed app never comes here (it starts on /forms). The one thing read from the database is the open
 * period's semester and dates, which are no secret; if that fails or is slow, the page still shows.
 */
export default async function LandingPage() {
  if (await currentStudent()) redirect("/forms");
  const view = periodView(await landingPeriod());

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-outline-variant/50 bg-surface">
        <div className={cx(WIDTH, "flex h-16 items-center justify-between gap-gutter-lg")}>
          <div className="flex items-center gap-gutter-sm">
            <CampusSeal size={40} />
            <div className="flex flex-col">
              <span className="font-title text-title-lg leading-6 text-primary">LEAF</span>
              <span className="font-label text-label-sm text-on-surface-variant">CTU Danao</span>
            </div>
          </div>
          <nav aria-label="On this page" className="hidden items-center gap-gutter-xl lg:flex">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={cx(FOCUS, "font-label text-label-lg hover:text-primary")}>
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-gutter-sm">
            <div className="hidden md:block">
              <PillButton
                href={SAO_SIGN_IN.href}
                variant="outlined"
                icon="lock"
                className="px-gutter-lg whitespace-nowrap"
              >
                {SAO_SIGN_IN.label}
              </PillButton>
            </div>
            {/* The smallest phones have no room for it; the hero and the menu have the same button. */}
            <div className="hidden min-[360px]:block">
              <PillButton href={STUDENT_SIGN_IN.href} icon="person" className="px-gutter-lg whitespace-nowrap">
                {STUDENT_SIGN_IN.label}
              </PillButton>
            </div>
            <LandingMenu links={[...LINKS, STUDENT_SIGN_IN, SAO_SIGN_IN]} />
          </div>
        </div>
      </header>

      <main className="flex flex-col gap-12 pb-12 md:gap-16 md:pb-16">
        <section
          className={cx(WIDTH, "grid items-center gap-section pt-section md:grid-cols-2 md:gap-12 md:pt-12")}
          aria-labelledby="headline"
        >
          <div className="flex flex-col items-start gap-gutter-xl">
            <PeriodChip view={view} />
            <h1
              id="headline"
              className="font-display text-display-lg-mobile text-balance text-on-surface lg:text-display-lg"
            >
              Your voice shapes better teaching.
            </h1>
            <p className="max-w-xl font-body text-body-lg text-on-surface-variant">
              LEAF is the faculty evaluation website of CTU Danao. Students rate their instructors here: it takes
              minutes, works on a phone, and ratings are confidential.
            </p>
            <div id="hero-actions" className="flex w-full flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-md sm:flex-row sm:flex-wrap">
                <PillButton href={STUDENT_SIGN_IN.href} icon="person" large>
                  {STUDENT_SIGN_IN.label}
                </PillButton>
                <PillButton href={SAO_SIGN_IN.href} icon="lock" variant="outlined" large>
                  {SAO_SIGN_IN.label}
                </PillButton>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                First time here as a student?{" "}
                <Link href="/activate" className={cx(FOCUS, "font-label text-label-lg text-primary underline")}>
                  Activate your account
                </Link>
              </p>
              <p className="font-body text-body-md text-on-surface-variant">
                Just looking?{" "}
                <a href="#about" className={cx(FOCUS, "font-label text-label-lg text-primary underline")}>
                  See what LEAF is
                </a>
                . No account needed.
              </p>
            </div>
          </div>
          <PhonePreview />
        </section>

        <section className={WIDTH} aria-label="Evaluation period">
          <div className="flex flex-col gap-gutter-lg rounded-md border border-outline-variant/60 bg-surface-container-low p-gutter-lg sm:flex-row sm:items-center sm:p-gutter-xl">
            <IconCircle name="calendar_month" />
            <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h2 className="font-title text-title-md text-on-surface">{view.title}</h2>
                {(view.state === "open" || view.state === "soon") && (
                  <StateChip open={view.state === "open"}>{view.state === "open" ? "Open" : "Opens soon"}</StateChip>
                )}
              </div>
              <p className="font-body text-body-md text-on-surface-variant">{view.detail}</p>
            </div>
            {view.state === "soon" ? (
              <ArrowLink href="/activate">Activate your account</ArrowLink>
            ) : (
              view.state !== "closed" && <ArrowLink href={STUDENT_SIGN_IN.href}>{STUDENT_SIGN_IN.label}</ArrowLink>
            )}
          </div>
        </section>

        <section id="about" className={cx(WIDTH, "flex scroll-mt-20 flex-col gap-gutter-xl")}>
          <div className="grid gap-gutter-xl lg:grid-cols-2 lg:items-center lg:gap-12">
            <div className="flex flex-col gap-gutter-lg">
              <h2 className={H2}>What is LEAF?</h2>
              {ABOUT.map((p) => (
                <p key={p.slice(0, 20)} className="font-body text-body-lg text-on-surface-variant">
                  {p}
                </p>
              ))}
            </div>
            <dl className="grid grid-cols-2 gap-gutter-lg">
              {FACTS.map((f) => (
                <div
                  key={f.label}
                  className="flex flex-col-reverse justify-end rounded-md bg-surface-container p-gutter-lg"
                >
                  <dt className="font-body text-body-md text-on-surface-variant">{f.label}</dt>
                  <dd className="font-headline text-headline-sm text-primary sm:text-headline-md">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <h3 className="font-title text-title-lg text-on-surface">Who uses it</h3>
          <ul className="grid gap-gutter-lg md:grid-cols-3">
            {PEOPLE.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </ul>
        </section>

        <section className={cx(WIDTH, "flex flex-col gap-gutter-xl")} aria-labelledby="inside">
          <div className="flex flex-col gap-gutter-sm">
            <h2 id="inside" className={H2}>
              See it before you sign in
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant">
              This is what students rate, and what they get when they finish.
            </p>
          </div>
          <div className="grid items-start gap-gutter-xl md:grid-cols-2 lg:grid-cols-3">
            <ul className="flex flex-col gap-gutter-lg md:col-span-2 md:grid md:grid-cols-3 lg:col-span-1 lg:flex">
              {PART_GUIDE.map((p) => (
                <li
                  key={p.name}
                  className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant/60 bg-surface-container-low p-gutter-lg"
                >
                  <h3 className="font-title text-title-md text-on-surface">{p.name}</h3>
                  <p className="font-body text-body-md text-on-surface-variant">{p.about}</p>
                  <p className="border-l-2 border-primary pl-gutter-md font-body text-body-md text-on-surface">
                    <span className="block font-label text-label-md text-on-surface-variant">
                      One of its statements
                    </span>
                    {p.example}
                  </p>
                </li>
              ))}
            </ul>
            <RatingPreview />
            <ReceiptPreview />
          </div>
        </section>

        <section id="how-it-works" className={cx(WIDTH, "flex scroll-mt-20 flex-col gap-gutter-xl")}>
          <h2 className={H2}>How it works</h2>
          <ol className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="flex flex-col gap-gutter-md rounded-md border border-outline-variant/60 bg-surface-container-low p-gutter-lg sm:p-gutter-xl"
              >
                <div className="flex items-center justify-between">
                  <IconCircle name={s.icon} />
                  <span className="rounded-sm bg-secondary-container px-gutter-sm py-gutter-xs font-label text-label-md text-on-secondary-container">
                    Step {i + 1}
                  </span>
                </div>
                <h3 className="font-title text-title-md text-on-surface">{s.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="features" className={cx(WIDTH, "flex scroll-mt-20 flex-col gap-gutter-xl")}>
          <h2 className={H2}>Features for students</h2>
          <ul className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </ul>
        </section>

        {/* The SAO's own theme (Slate, Inter), so staff recognise their side. */}
        <section className={WIDTH} aria-labelledby="sao">
          <div className="theme-sao">
            <div className="flex flex-col gap-6 rounded-lg border border-line bg-surface p-4 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-1">
                  <h2 id="sao" className="font-headline text-headline-lg text-ink">
                    Features for the SAO
                  </h2>
                  <p className="font-body text-body-lg text-ink-2">
                    The Student Affairs Office runs the whole evaluation from one place, on a computer or a phone.
                  </p>
                </div>
                <Button href={SAO_SIGN_IN.href} icon="lock" className="h-12 shrink-0 sm:h-10">
                  {SAO_SIGN_IN.label}
                </Button>
              </div>
              <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {SAO_FEATURES.map((f) => {
                  const item = SAO_NAV.find((n) => n.href === f.href)!;
                  return (
                    <li key={f.href} className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary-soft text-on-primary-soft">
                        <Icon name={item.icon} className="text-[20px]" />
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <h3 className="font-title text-title-lg text-ink">{item.label}</h3>
                        <p className="font-body text-body-md text-ink-2">{f.body}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>

        <section id="privacy" className="scroll-mt-16 bg-primary-container py-12 text-on-primary-container">
          <div className={cx(WIDTH, "flex flex-col gap-gutter-xl")}>
            <div className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-sm md:text-headline-md">Your ratings are confidential</h2>
              <p className="max-w-3xl font-body text-body-lg">
                The Student Affairs Office (SAO) sees who has finished, so they can remind those who haven&apos;t.
                Instructors get combined results, without names.
              </p>
            </div>
            <ul className="grid gap-gutter-lg md:grid-cols-3">
              {PRIVACY_PROMISES.map((p) => (
                <li key={p.text} className="flex items-start gap-gutter-md rounded-md bg-surface p-gutter-lg">
                  <Icon name={p.icon} className="shrink-0 text-primary" />
                  <span className="font-title text-title-md text-on-surface">{p.text}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/privacy?from=/"
              className={cx(
                FOCUS,
                "inline-flex w-fit items-center gap-gutter-sm py-gutter-sm font-label text-label-lg underline",
              )}
            >
              Read the privacy notice
              <Icon name="arrow_forward" className="text-[18px]" />
            </Link>
          </div>
        </section>

        <div className={WIDTH}>
          <section
            aria-labelledby="install"
            className="flex flex-col gap-gutter-lg rounded-md bg-surface-container p-gutter-lg sm:flex-row sm:items-center sm:p-gutter-xl"
          >
            <IconCircle name="install_mobile" />
            <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
              <h2 id="install" className="font-title text-title-md text-on-surface">
                Install LEAF on your phone
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Android: open this page in Chrome and tap Install app. iPhone: in Safari, tap Share, then Add to Home
                Screen.
              </p>
            </div>
            <div className="empty:hidden sm:shrink-0">
              <InstallPrompt buttonOnly />
            </div>
          </section>
        </div>

        <section id="faq" className={cx(WIDTH, "flex scroll-mt-20 flex-col gap-gutter-xl")}>
          <h2 className={H2}>Frequently asked questions</h2>
          <div className="flex flex-col gap-gutter-sm">
            {faq(view.deadline).map((f, i) => (
              <details
                key={f.q}
                name="faq"
                open={i === 0}
                className="group rounded-md border border-outline-variant bg-surface-container-low"
              >
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-gutter-lg rounded-md px-gutter-lg py-gutter-md font-title text-title-md text-on-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none sm:px-gutter-xl [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Icon
                    name="expand_more"
                    className="duration-state-change shrink-0 text-on-surface-variant transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="flex max-w-3xl flex-col items-start gap-gutter-sm px-gutter-lg pb-gutter-lg sm:px-gutter-xl">
                  <p className="font-body text-body-md text-on-surface-variant">{f.a}</p>
                  {f.link && <ArrowLink href={f.link.href}>{f.link.label}</ArrowLink>}
                </div>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* The extra space on phones keeps the Student sign in bar off the last lines. */}
      <footer className="mt-auto border-t border-outline-variant/50 bg-surface-container pb-20 md:pb-0">
        <div
          className={cx(WIDTH, "flex flex-col gap-gutter-xl py-section lg:flex-row lg:items-center lg:justify-between")}
        >
          <div className="flex items-center gap-gutter-md">
            <CampusSeal size={48} />
            <div className="flex min-w-0 flex-col font-body text-body-sm text-on-surface-variant">
              <span className="font-title text-title-sm text-on-surface">
                Cebu Technological University · Danao Campus
              </span>
              <span>Student Affairs Office · {CAMPUS_ADDRESS}</span>
              <a href={`mailto:${SAO_EMAIL}`} className={cx(FOCUS, "w-fit underline")}>
                {SAO_EMAIL}
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-gutter-xl gap-y-gutter-xs font-label text-label-md text-on-surface-variant">
            {[
              { href: "/privacy?from=/", label: "Privacy notice" },
              { href: "/report?from=/", label: "Report a Problem" },
              STUDENT_SIGN_IN,
              SAO_SIGN_IN,
            ].map((l) => (
              <Link key={l.href} href={l.href} className={cx(FOCUS, "py-gutter-md hover:text-primary")}>
                {l.label}
              </Link>
            ))}
            <span>© 2026 LEAF</span>
          </div>
        </div>
      </footer>
      <StickySignIn watch="hero-actions" />
    </div>
  );
}

function FeatureCard({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <li className="flex items-start gap-gutter-lg rounded-md border border-outline-variant/60 bg-surface-container-low p-gutter-lg sm:p-gutter-xl">
      <IconCircle name={icon} />
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <h3 className="font-title text-title-md text-on-surface">{title}</h3>
        <p className="font-body text-body-md text-on-surface-variant">{body}</p>
      </div>
    </li>
  );
}

function IconCircle({ name }: { name: IconName }) {
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
      <Icon name={name} />
    </span>
  );
}

function ArrowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cx(
        FOCUS,
        "inline-flex w-fit items-center gap-gutter-sm py-gutter-sm font-label text-label-lg text-primary hover:underline",
      )}
    >
      {children}
      <Icon name="arrow_forward" className="text-[18px]" />
    </Link>
  );
}

function StateChip({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cx(
        "rounded-sm px-gutter-sm py-0.5 font-label text-label-md",
        open ? "bg-success-container text-on-success-container" : "bg-secondary-container text-on-secondary-container",
      )}
    >
      {children}
    </span>
  );
}

/** Above the headline: is there something to do now? */
function PeriodChip({ view }: { view: PeriodView }) {
  const dated = view.state === "open" || view.state === "soon";
  return (
    <p className="inline-flex items-center gap-gutter-sm rounded-sm border border-outline-variant px-gutter-md py-gutter-xs font-label text-label-md text-on-surface">
      <span
        aria-hidden="true"
        className={cx("h-2 w-2 shrink-0 rounded-full", view.state === "open" ? "bg-success" : "bg-outline")}
      />
      {view.status}
      {dated && ` · ${view.title}`}
    </p>
  );
}
