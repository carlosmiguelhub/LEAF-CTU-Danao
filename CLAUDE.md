# LEAF - CTU Danao Faculty Assessment

LEAF (Learner Evaluation and Assessment of Faculty) is a SAST-only site:
students rate their instructors; the Student Affairs Office (SAO) runs it.
Rules live in docs/SPEC.md. Decisions that refine the spec live in
docs/DECISIONS.md. Designs live in Design/. Read them before changing a feature.
The build plan is "LEAF build guide implementing with Claude Code.md";
docs/PROGRESS.md says which phase is done.

## Roles (only two)
- Student: mobile-first PWA. Signs in with Student ID + password. First
  sign-in and forgot password use Student ID + birthdate. Custom session
  (signed httpOnly cookie "leaf-student", STUDENT_SESSION_SECRET), NOT
  Supabase Auth. requireStudent() in src/lib/auth/student.ts checks the
  cookie and session_version; src/proxy.ts renews the 2-hour idle clock.
  Passwords: scrypt (src/lib/auth/password.ts). Actions in
  src/app/(student)/actions.ts.
- SAO admin: web under /admin, designed for desktop and usable on any width. Supabase Auth email + password,
  mandatory TOTP 2FA (aal2), must choose own password on first sign-in.
  Steps: /admin/login -> /admin/setup-2fa (first time) or /admin/verify
  -> /admin/new-password. All Supabase Auth calls run in server actions;
  cookies are httpOnly and scoped to /admin. src/proxy.ts refreshes the
  session and enforces the 30-minute idle timeout (ADMIN_SESSION_SECRET).
  Lockouts: throttle_* SQL functions + src/lib/auth/limits.ts.
- Instructors have no login. They are records that get rated.

## Stack
Next.js 16 (App Router, server actions) + TypeScript strict, Supabase Postgres,
Tailwind 4, Zod 4, SheetJS (imports), @react-pdf/renderer (reports),
Serwist (PWA), Vitest (unit), Playwright (e2e). Package manager: pnpm.

## Supabase status: TEST PROJECT LINKED
Project "LEAF-Ctu Danao" (ref pxwrdgzdkgrqjifrztek, Singapore) is linked;
all migrations are applied (pnpm supabase db push --remote). Use it with
made-up data only. Keys live in .env.local (never commit it). CI still
uses its own local Supabase. Code must still build and unit tests must
pass without a database; anything that needs the DB fails with a clear
"not configured" error from src/lib/db/server.ts, never at import time.
pnpm db:types regenerates src/lib/db/database.types.ts from the project.

## Hard rules
- The browser never talks to the database. All reads/writes go through
  server code using the service-role client in src/lib/db/server.ts.
- RLS is ON for every table with no policies. Never add an anon policy.
- Every admin action calls requireAdmin(); every student action calls
  requireStudent(). Validate all input with Zod.
- Never show a student their score. Never show the SAO which student gave
  which answer. Comments are shown unnamed.
- Birthdates are stored only as HMAC hashes (BIRTHDATE_PEPPER).
- Schema changes only through new files in supabase/migrations/.
  Never edit an applied migration.
- Times shown in Asia/Manila.

## Questionnaire and scoring (src/modules/sast/)
- 30 required items, 3 parts of 10: I Management (1-10), II Performance
  (11-20), III Personality (21-30). Scale 5..1. Optional comment (2,000 chars).
- Means are integers in hundredths (4.86 -> 486). Part means rounded half
  up; overall mean = average of the shown part means rounded UP. Verbal
  description: O >= 4.20, VS >= 3.40, S >= 2.60, F >= 1.80, else U.
  Flagged = overall S or lower.
- Scoring is pure functions with unit tests. Do not change cut-offs
  without updating the tests and docs/SPEC.md.

## Design
- Student UI: Design/stitch_ctu_danao_leaf_portal/ (Material 3, primary
  #6750A4, Roboto, 390px frame, bottom nav: My Forms, Report a Problem, Profile).
- SAO UI: Design/stitch_leaf_sao_admin_portal/ (Slate, primary #7B50D9,
  Inter + JetBrains Mono for numbers, 240px sidebar, 1440px).
  Responsive (DECISIONS 76): from 1024px the sidebar sits beside the page and
  collapses to a 72px icon rail (cookie leaf-sao-nav, components/sao/nav-state.ts);
  below 1024px it is a slide-in menu behind the ☰ in <TopBar> (AdminShell.tsx).
  DataTable rows turn into label/value cards below 768px. New SAO pages: main
  padding p-4 sm:p-6 lg:p-8, filter fields w-full sm:w-N, grids grid-cols-1 sm:...
- Both sides share token NAMES with different values. src/styles/tokens.css
  maps names to CSS variables (@theme inline); src/styles/student.css sets
  them under .theme-student and src/styles/sao.css under .theme-sao. The
  route-group layouts put the theme class on their wrapper.
  Never hard-code hex colours in components.
- Light and dark mode: each side has a light and a dark palette in
  scripts/gen-tokens.mjs (run it, then prettier). Dark applies on screen
  when html[data-theme="dark"] or, with no choice, the system is dark;
  print stays light. The choice is the leaf-theme cookie (src/lib/theme.ts),
  set by <ThemeSwitch> (Profile, SAO sidebar). tests/unit/tokens.test.ts
  checks contrast in both modes: run it after changing a colour.
- Brand mark: the CTU seal beside the word LEAF, via <CampusSeal size={n}/>
  (src/components/ui/CampusSeal.tsx, src/assets/ctu-seal.webp; source image in Design/).
  The favicon (src/app/favicon.ico) and the PWA / home-screen icons (public/icons/)
  are the seal too: regenerate them with python scripts/gen-icons.py (Pillow).
- Icons: Material Symbols via <Icon name="..."/> (src/components/ui/Icon.tsx).
  The font is subset to ICON_NAMES; add a name there before using it.
  Size an icon with text-[Npx]. Its class is leaf-icon, never
  .material-symbols-outlined (Google's CSS would override the size).
- The Stitch HTML is a visual reference: rebuild it as React components,
  do not paste it. Ignore its sample names and numbers.
- Do not read Design/stitch_ctu_danao_leaf_portal/submitted/code.html in
  full (1 MB embedded image).

## Layout
src/app/(student)/...   student pages
src/app/admin/(signin)  SAO sign-in steps (no shell)
src/app/admin/(app)     SAO pages behind requireAdmin(), with sidebar (grouped nav in
                        components/sao/nav.ts, admin + Sign out at the bottom);
                        start each page with <AdminTopBar/> (shows the active period)
src/app/(student)/receipt  completion receipt (+ /receipt/pdf): only once every form is
                        submitted; code = HMAC(RECEIPT_SECRET), checked at /admin/receipts
                        (src/modules/receipts, DECISIONS 71-72)
src/lib/auth            requireAdmin(), sign-in rules, lockouts, idle cookie
src/app/dev/kit         component gallery (both themes); /dev/rating previews the rating form;
                        /dev/report shows the two PDFs with made-up data
src/modules/<feature>/  logic per feature (sast, imports, periods, forms, progress,
                        problems, results, reports, settings, audit, dashboard)
src/components/student, src/components/sao, src/components/ui

SAO forms: <ActionForm> (components/sao/ActionForm.tsx) + a server action
returning ActionState; turn Postgres refusals into sentences with
dbMessage() (src/lib/db/errors.ts). Reads that can pass 1,000 rows use
fetchAll() (src/lib/db/fetch-all.ts). Imports go in dependency order:
instructors/subjects, classes, students, enrolments (docs/DECISIONS.md 17-24).

PWA (student side only): src/app/sw.ts (Serwist) caches the app shell only,
never pages or anything with student data; it runs in production builds
(E2E_PROD=1 pnpm test:e2e to test it). Rating answers go to IndexedDB first
(src/modules/forms/drafts.ts, draft-store.ts); clear drafts on submit and log out.

SAO pages keep their state in the URL (filters, page, open drawer) via a
read*Params / *Href pair in the feature module. Counts for Progress and the
dashboard come from period_progress_rows + src/modules/progress/summary.ts;
means from period_instructor_sums + resultFromTotals (src/modules/sast).
Results and reports read names and colleges from the snapshot taken at close
(period_result_instructors); pure mapping in src/modules/results (table.ts,
detail.ts), PDFs in src/modules/reports (@react-pdf/renderer, built-in fonts,
long bond; pass text through pdfText()). The college PDF copies the SAO's printed report
(docs/templates); its logos and rankings footer are data URIs in src/modules/reports/report-images.ts,
made by python scripts/gen-report-images.py. PDFs are final results only: refuse
while the period is open. No React context/hooks in PDF components (route
handlers run React's server build).
CSV and PDF downloads: toCsv() in src/lib/csv.ts (BOM, formula guard); log
each download with audit().

Scheduled jobs: Vercel Cron (vercel.json) calls /api/cron/* with
Authorization: Bearer CRON_SECRET, checked by cronAuthorized() (src/lib/cron.ts).
close-periods at 00:05 Manila; reminders at 08:00 Manila.

Notifications (src/modules/notifications, docs/plans/notifications.md):
student_notifications is the bell list and the record of what was sent
(unique student+period+key, so a job can run twice). Web push via web-push
and VAPID keys (NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
VAPID_SUBJECT); src/app/sw.ts shows pushes. Text = counts and dates only,
never an instructor, subject or score. Logout and a sign-in reset delete
the student's push_subscriptions. Pushes only 8 AM-8 PM Manila.

## Commands
pnpm dev | pnpm test | pnpm test:e2e | pnpm lint | pnpm typecheck
pnpm supabase start | pnpm supabase db reset | pnpm supabase migration new <name>
pnpm admin:create --email x --name "Full Name" | pnpm admin:reset --email x

CI: .github/workflows/ci.yml (checks, then e2e against a local Supabase).
A PostToolUse hook (.claude/settings.json) runs pnpm typecheck after every
.ts/.tsx edit; fix what it reports before moving on.

## Definition of done for any change
typecheck, lint and unit tests pass; new logic has tests; CLAUDE.md
and docs/PROGRESS.md updated if behaviour changed.
