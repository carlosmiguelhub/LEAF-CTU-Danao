import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/sao/Button";
import { PillButton } from "@/components/student/PillButton";
import { PRIVACY_PROMISES } from "@/components/student/PrivacyText";
import { CampusSeal } from "@/components/ui/CampusSeal";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";
import { currentStudent } from "@/lib/auth/student";
import { CAMPUS_ADDRESS, SAO_EMAIL } from "@/lib/campus";
import { FEATURES, STEPS, faq } from "@/modules/landing/content";
import { type PeriodView, periodView } from "@/modules/landing/period";
import { landingPeriod } from "@/modules/landing/server";
import { InstallPrompt } from "./_forms/InstallPrompt";
import { LandingMenu } from "./_landing/LandingMenu";
import { PhonePreview } from "./_landing/PhonePreview";
import { StickySignIn } from "./_landing/StickySignIn";

export const metadata: Metadata = {
  title: { absolute: "LEAF — CTU Danao faculty evaluation" },
  description:
    "Learner Evaluation and Assessment of Faculty: where CTU Danao students rate their instructors. Confidential, on your phone.",
};

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "FAQ" },
];
const SAO_LINK = { href: "/admin/login", label: "SAO sign in" };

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
          <nav aria-label="On this page" className="hidden items-center gap-section md:flex">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={cx(FOCUS, "font-label text-label-lg hover:text-primary")}>
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-gutter-sm">
            <div className="hidden md:block">
              <PillButton href={SAO_LINK.href} variant="text">
                {SAO_LINK.label}
              </PillButton>
            </div>
            <PillButton href="/login" className="whitespace-nowrap">
              Sign in
            </PillButton>
            <LandingMenu links={[...LINKS, SAO_LINK]} />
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
              LEAF (Learner Evaluation and Assessment of Faculty) is where CTU Danao students rate their instructors. It
              takes minutes, works on your phone, and your ratings are confidential.
            </p>
            <div id="hero-actions" className="flex w-full flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-md sm:flex-row">
                <PillButton href="/login" large>
                  Sign in
                </PillButton>
                <PillButton href="/activate" variant="outlined" large>
                  Activate your account
                </PillButton>
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                First time? Activate your account with your Student ID.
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
              view.state !== "closed" && <ArrowLink href="/login">Sign in to see your forms</ArrowLink>
            )}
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

        <section className={cx(WIDTH, "flex flex-col gap-gutter-xl")} aria-labelledby="why">
          <h2 id="why" className={H2}>
            Why use LEAF
          </h2>
          <ul className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li
                key={f.title}
                className="flex items-start gap-gutter-lg rounded-md border border-outline-variant/60 bg-surface-container-low p-gutter-lg sm:p-gutter-xl"
              >
                <IconCircle name={f.icon} />
                <div className="flex min-w-0 flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-md text-on-surface">{f.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant">{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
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

        <div className={cx(WIDTH, "flex flex-col gap-gutter-lg")}>
          {/* The SAO's own theme (Slate, Inter), so staff recognise their side. */}
          <section className="theme-sao" aria-labelledby="sao">
            <div className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 sm:flex-row sm:items-center sm:p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-soft text-on-primary-soft">
                <Icon name="badge" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 id="sao" className="font-title text-title-lg text-ink">
                  For SAO staff
                </h2>
                <p className="font-body text-body-md text-ink-2">
                  Import classes, follow progress and print the SAST Consolidated Reports.
                </p>
              </div>
              <Button href={SAO_LINK.href} variant="secondary" icon="lock" className="h-12 sm:h-10">
                {SAO_LINK.label}
              </Button>
            </div>
          </section>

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

      {/* The extra space on phones keeps the Sign in bar off the last lines. */}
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
              SAO_LINK,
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
