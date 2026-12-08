# Progress

Phases from "LEAF build guide implementing with Claude Code.md". Newest last.

## Phase 0: scaffold, tokens, UI kit — done 2026-12-05
- Next.js 16.4.5 (App Router) + React 19.3, TypeScript strict (+ noUncheckedIndexedAccess), Tailwind 4, Zod 4,
  ESLint 9, Prettier, Vitest 5, Playwright. pnpm 10.
- Tokens: `scripts/gen-tokens.mjs` writes `src/styles/tokens.css` (@theme inline, names -> CSS vars),
  `student.css` (.theme-student) and `sao.css` (.theme-sao), with exact values from the Stitch tailwind configs.
- Fonts: Roboto, Inter, JetBrains Mono via next/font. Material Symbols subset to `ICON_NAMES`.
- Student kit: AppBar, BottomNav, Card, PillButton, TextField, StatusChip, ProgressBar, StudentFrame.
- SAO kit: Sidebar (9 items; now grouped, with the admin and Sign out), TopBar, StatCard, DataTable, Badge + VdBadge, Button, Input.
- `/dev/kit` shows everything on both themes (404 in production). e2e: `tests/e2e/kit.spec.ts`.
- Supabase: placeholder `.env.local` only.

## Phase 1: database schema — done 2026-12-05
- Migrations in `supabase/migrations/` (core, evaluation, rules, security) + `supabase/seed.sql` (4 colleges,
  5 programs, current semester). `supabase/config.jsonc` from `supabase init` (defaults).
- All spec rules enforced in Postgres: open/close/cancel periods, class freeze + close snapshot, one response per
  student per class per period, one period per class per semester, one open period, submit needs 30 answers and
  computes the score, submitted forms locked except an audited SAO void, append-only audit log, no truncate.
- RLS on every table, no policies; anon/authenticated hold no privileges; functions service-role only.
- `tests/db/schema.test.ts`: 22 tests on PGlite (in-memory Postgres) — runs in `pnpm test`, no Docker needed.
- `src/lib/db/server.ts`: server-only service-role client; throws `DbNotConfiguredError` while placeholders.
- **Not done (needs a live Supabase):** `pnpm supabase db reset` on the real stack, generated types (`pnpm db:types`).

## Phase 2: scoring module — done 2026-12-05
- `src/modules/sast/`: `instrument.ts` (30 items, 3 parts, 5..1 scale, short labels ≤ 9 chars),
  `scoring.ts` (part means half up, overall rounded UP, O/VS/S/F/U, flagged = S or lower, form validation,
  report names), `aggregate.ts` (per class, per instructor pooled across classes, per item, per college report).
- Integer hundredths throughout, so 4.195 → 4.20 exactly.
- 39 tests written first: boundaries, all-5s, all-1s, missing answer rejected, SPEC worked example
  (4.84 / 4.30 / 3.33 → 4.16 VS), multi-class pooling, and a check that the migration's 30 items match
  `instrument.ts` word for word.

## Phase 3: SAO sign-in, 2FA and admin shell — built 2026-12-05 (live sign-in test waits for Supabase)
- **Sign-in steps** in `src/app/admin/(signin)/`: login, then setup-2fa (first time) or verify (every
  time), then new-password (12+ characters, while `must_choose_password`). Server actions are in `actions.ts`,
  with Zod on every input.
- **`requireAdmin()`** in `src/lib/auth/admin.ts` checks: a Supabase session (getUser), a row in `admins`,
  aal2, a password the admin chose, and activity in the last 30 minutes.
  - The order of checks is the pure `nextStep()` in `steps.ts`.
  - `requireStep()` guards the sign-in pages.
  - Every admin route runs per request (`connection()`) and is never prerendered.
- **Proxy** (`src/proxy.ts`) refreshes the session and enforces the 30-minute idle timeout with a signed cookie.
- **Lockouts:** migration `20261205000005_throttle.sql` (atomic `throttle_*` functions) and
  `src/lib/auth/limits.ts`. Limits are 5 tries per email + IP, 20 per IP, and 5 wrong codes per account, each
  locking for 15 minutes.
- **Audit:** `src/lib/audit.ts` logs sign-in, refused sign-in, 2FA set up, password chosen and sign-out.
- **Shell** in `src/app/admin/(app)/`: sidebar and TopBar (rearranged later: see "SAO shell rearranged"),
  and an empty Dashboard with "Getting started" steps.
- **Account scripts:** `pnpm admin:create` and `pnpm admin:reset` set temporary passwords. Both refuse to run
  while Supabase is a placeholder.
- **Fixed on the way:** icon sizes were ignored everywhere (DECISIONS 16), and the SAO half of the dev kit
  collapsed on phones.
- **Tests:**
  - 27 new unit tests: steps, idle cookie, limits, input rules, period label and the TOTP helper.
  - 7 lockout tests on PGlite.
  - Playwright: no session goes to the sign-in page, and the placeholder notice shows.
  - The full TOTP flow, non-admin refusal and lockout tests are in `tests/e2e/admin-auth.spec.ts`. They skip
    until Supabase is configured.

### To finish Phase 3 once Supabase exists
1. Run `pnpm supabase start` (with Docker Desktop running) or create a hosted project. Put the URL, anon key,
   service key and a 32+ character `ADMIN_SESSION_SECRET` in `.env.local`.
2. Turn on TOTP MFA and turn off sign-ups. For a hosted project, that's in the Auth settings; for a local one,
   in `supabase/config.jsonc`.
3. Run `pnpm supabase db reset`, `pnpm db:types`, then `pnpm test:e2e`. The three skipped SAO tests must pass.
4. Run `pnpm admin:create --email ... --name "..."` for the first real SAO.

## Phase 4: Imports and Records — built 2026-12-05 (runs against a database once Supabase exists)
- **Imports** (`/admin/imports`, `src/modules/imports/`): instructors, subjects, classes, students (with
  birthdate) and irregular enrolments, from CSV or XLSX.
  - The browser parses with SheetJS 0.20.3 (loaded only on this page) and validates every row with the shared
    Zod schemas; the preview shows row errors and duplicate rows.
  - "Check" re-validates on the server, resolves names to ids and asks "Same one?" for close matches
    (`similar.ts`). "Start import" writes the valid rows through one SQL function per kind, in one
    transaction, and records the batch and the audit line. Import history lists the last 20.
  - CSV templates with an example row; sample files with deliberate errors in `tests/fixtures/imports/`.
- **Migration `20261205000006_imports.sql`:** `enrolments.source`, the section enrolment triggers,
  `ensure_section`, and `import_instructors / subjects / classes / students / enrolments` (DECISIONS 17-22).
- **Records** (`/admin/records`, `src/modules/records/`): tabs Instructors, Students, Subjects, Colleges &
  Programs, Classes, with search, college and term filters, 25 per page, and a drawer per record.
  - Add, edit and delete with the import checks; deletes are off (with the reason) when the database would refuse.
  - Student drawer: correct names, suffix, college and birthdate (hashed); reset sign-in (`unclaim_student`);
    the student's classes with each form's status only; void a submitted form with a required reason.
  - Every change is audited. Postgres refusals become sentences (`src/lib/db/errors.ts`).
- **Shared pieces:** `ActionForm` (server action + per-field errors; keeps what was typed on error),
  `Drawer`, `Pager` + `PillTabs`, `Select`; `fetchAll` (pages past PostgREST's 1,000-row cap);
  `formatDate` / `formatDateTime` in Asia/Manila; `hashBirthdate`.
- **Tests:** 160 unit tests in all (imports parsing, validation, resolution, records forms and URL state,
  birthdate hashing, dates, db errors), including 9 import tests on PGlite.
- **Waits for Supabase:** clicking through an import and Records against a real database.

## Phase 5: Evaluation periods — built 2026-12-05 (runs against a database once Supabase exists)
- **`/admin/periods`:** periods table (status, colleges, classes, forms submitted, dates) and a drawer per period.
  - Create a draft: semester + school year (created if new), colleges, optional start and end days.
  - Draft: edit colleges and dates; "N classes would be rated"; Open (refused with a reason when another period is
    open or no class matches); Cancel draft.
  - Open: move the end date; Close with "N students still have forms left"; Cancel while nothing is submitted.
  - Closed: read-only; the report snapshot was frozen at close.
  - Current semester picker. The active-period badge and the whole admin layout refresh after every change.
- **Migration `20261205000007_periods.sql`:** `create_period`, `update_period`, `ensure_semester`,
  `set_current_semester`, `period_class_count`, `admin_check`. Open / close / cancel / snapshot were already in
  Phase 1's rules.
- **Scheduled close:** `/api/cron/close-periods` (bearer `CRON_SECRET`) + `vercel.json` cron at 00:05 Manila;
  the page also closes due periods when it loads (DECISIONS 27).
- **Tests:** 173 unit tests in all. New: period form rules and Manila day boundaries, the cron secret check, and
  7 PGlite tests for the new functions (the state changes and the closing snapshot were already covered in
  `tests/db/schema.test.ts`). e2e: admin pages need a session; the cron route refuses without the secret.
- **Waits for Supabase:** clicking through create → open → close on a real database; setting `CRON_SECRET` in
  Vercel.

## Phase 6: Student sign-in — built 2026-12-05 (the live flow test waits for Supabase)
- **Pages** (`src/app/(student)/`): `/login`, `/activate` → `/activate/confirm`, `/forgot` →
  `/forgot/new-password`, `/privacy` (public), `/profile` (details, change password, log out), and a minimal
  `/forms` that Phase 7 fills. `/` sends students to `/forms` or `/login`.
- **Activation:** Student ID + birthdate dropdowns (or last name, per `settings.student_sign_in_method`) checked
  against the HMAC; then "Is this you?" (name, college, current section), privacy consent, password (8+, letters,
  not the Student ID). Forgot password uses the same check. No email anywhere.
- **Session** (`src/lib/auth/student-session.ts`, `student.ts`): signed httpOnly cookie with `session_version`,
  2 h idle (renewed by the proxy at most once a minute), 12 h cap. `requireStudent()` checks the cookie and the
  version; log out and password changes raise it.
- **Lockouts and Turnstile:** `student-rules.ts` limits, `throttle_failures` (migration
  `20261205000008_student_sign_in.sql`) for the captcha threshold, `turnstile.ts` + `<Turnstile/>` widget.
- **Audit:** `student.claim`, `student.password_reset`, `student.password_change` (actor `student:<id>`).
- **Tests:** 190 unit tests in all (session and ticket cookies, scrypt, input rules, captcha thresholds,
  Turnstile, failure counts on PGlite). e2e on a 390 px phone: signed-out redirects, privacy page, class link,
  placeholder notice. The full activate → log out → sign in → forgot password test
  (`tests/e2e/student-auth.spec.ts`) skips until Supabase is configured.
- **To finish once Supabase exists:** set real `STUDENT_SESSION_SECRET` and `BIRTHDATE_PEPPER` (32+ characters
  each; the pepper must never change once students are imported), optionally the Turnstile keys, then run
  `pnpm test:e2e`.

## Phase 7: My forms, rating form, submit — built 2026-12-05 (the live end-to-end test waits for Supabase)
- **My forms** (`/forms`): classes in the open period grouped by instructor, status chips, closing time in
  Manila, "N of M forms done · about X min left" bar with Continue, Not my class / Put back, and empty states
  (no open period, opens soon, no classes, all done).
- **Rating form** (`/rate/[classId]`): Part I, II, III, then Review; 5-to-1 buttons with short scale words;
  "x of 10 rated"; a first answer scrolls to the next unanswered statement; optional comment (2,000).
  Submit waits for every save, then the database checks the period, the enrolment and all 30 answers.
- **Autosave** (`src/modules/forms/queue.ts`): one request at a time, newest value per item, retries with
  backoff (1 s → 30 s), stops on a final refusal; status shown as Saved / Saving / Not saved yet.
- **Done** (`/rate/[classId]/done`): "Submitted. Nothing to print.", progress, Next form; inline SVG.
- **Migration `20261205000009_student_forms.sql`:** `student_my_forms`, `student_form_state` (no scores).
- **Dev preview:** `/dev/rating` shows the form with sample data (404 in production).
- **Tests:** 204 unit tests in all (queue with fake timers, progress and grouping, refusal wording) and 4 PGlite
  tests for the new functions. e2e: the rating form needs a session; "rate one class end to end" on a 390 px
  phone (`tests/e2e/rating.spec.ts`) skips until Supabase is configured.

## Phase 8: PWA and offline answers — built 2026-12-06 (the live offline test waits for Supabase)
- **Installable:** `src/app/manifest.ts` (LEAF, standalone, theme #6750A4, start_url `/forms`), icons in
  `public/icons/`, Apple web-app metadata in the root layout.
- **Service worker** (`src/app/sw.ts`, Serwist; served at `/serwist/sw.js` by `src/app/serwist/[path]/route.ts`):
  precaches the CSS, icons and `/offline`; caches hashed static files and the icon font as they load; pages are
  network-only, and offline a student page shows `/offline`. Registered by the student layout in production.
- **Install prompt** (`_forms/InstallPrompt.tsx`, logic in `src/modules/pwa/install.ts`): Android button, one-time
  iPhone tip; on sign-in and Profile.
- **Offline answers:** `src/modules/forms/drafts.ts` (pure) + `draft-store.ts` (IndexedDB via idb). The rating
  form keeps every tap on the phone first, merges unsent changes on reopen, retries at once when back online,
  shows "On this phone", and disables Submit offline. My forms (`_forms/PendingDrafts.tsx`) sends drafts left
  from earlier (offline, or after the session ran out). Submit and log out clear drafts.
- **Tests:** 215 unit tests in all (drafts, retryNow, install mode). e2e: manifest and offline page;
  `E2E_PROD=1 pnpm test:e2e` builds and starts production and checks that the worker caches only the shell and
  shows `/offline` (passes); "answers given offline reach the server" (`tests/e2e/rating.spec.ts`) skips until
  Supabase is configured.

## Phase 9: Dashboard, Progress, Problem reports, Settings — built 2026-12-06 (live flows wait for Supabase)
- **Migration `20261206000010_sao_pages.sql`:** `problem_reports.category`, `submit_problem_report` (5 an hour),
  `set_problem_report_solved`, `period_progress_rows`, `period_instructor_progress`, `period_instructor_sums`,
  `set_setting`, `remove_admin` (keeps 2). 6 PGlite tests.
- **Dashboard** (`/admin`): period, forms submitted, completion rate, flagged instructors (provisional while open),
  the semester's next step, completion by college, unsolved problem reports, recent SAO activity.
- **Progress** (`/admin/progress`): totals, by college, sections furthest behind first with a copyable class
  mayor link, by instructor, a section roster drawer (not signed in / not started / in progress / done), period
  and college filters, refresh every minute while open, reminder list CSV (`/admin/progress/reminders`).
- **Report a Problem** (`/report`): category, message, optional Student ID when signed out; linked from the bottom
  bar and every sign-in page, records the page it came from. SAO list (`/admin/problem-reports`): unsolved /
  solved / all, search, detail drawer, Mark solved / Open again.
- **Settings** (`/admin/settings`): SAO accounts (add with a temporary password, reset password and 2FA, remove,
  at least 2), My profile and password, student sign-in method, audit log viewer.
- **Logic and tests:** 246 unit tests in all: progress roll-ups, `resultFromTotals` = scoring from forms, CSV
  formula guard, problem form and page rules, next step, audit wording (checked against every action the code
  logs), settings forms. e2e: new SAO pages redirect to sign-in, the CSV needs a session, Report a Problem from
  sign-in; the live report test (and the 5-an-hour refusal) skips until Supabase is configured.

## Phase 10: Results, Instructor detail, PDF reports — built 2026-12-06 (live pages wait for Supabase)
- **Migration `20261206000011_results.sql`:** `period_result_instructors` (snapshot names, own college, programs
  taught), `period_instructor_classes`, `period_instructor_forms`, `period_class_sums`, `period_item_sums`,
  `period_instructor_comments` (text only, random order). Sums and counts only; service role only.
- **Results** (`/admin/results`): Management, Performance, Personality, Overall (mean + VD), forms; flagged rows
  yellow; filters in the URL (period, college, program, everyone / flagged, order, search), 50 a page, rating
  legend, CSV export (`/admin/results/export`, logged). While open: a Provisional notice and no PDF.
- **Instructor page** (`/admin/results/[id]?period=`): respondents, overall + VD, the three parts, response
  rate, per class, all 30 item means (weak ones shaded), comments unnamed in random order, instructor PDF.
- **Reports** (`/admin/reports`): per college: instructors, flagged, last downloaded, PDF; a preview of one
  college's report with per-instructor PDFs; download history. Closed periods only.
- **PDFs** (`src/modules/reports`): the SAST Consolidated Report per college and the instructor report, long
  bond, rendered in route handlers (`/admin/reports/college`, `/admin/reports/instructor`), each download logged.
  `/dev/report` shows both with made-up data (development only).
- **Tests:** `tests/db/results.test.ts` seeds the forms in `tests/fixtures/results`, closes the period, renders
  both PDFs, reads their text back and checks every number against the hand-calculated sheets there (half-up,
  round-up and cut-off edges, a voided and an unsent form, another college, an instructor with no forms, a rename
  after close). PDF page plan checked on rendered PDFs (56 / 66 rows, signature kept with the last rows).
  e2e: new pages and downloads redirect to sign-in; the sample PDFs render in Next. 271 unit + DB tests in all.

## Hardening audit (build guide, before the pilot) — 2026-12-06
- Every server action and route checked: admin ones call requireAdmin(), student ones requireStudent() or
  currentStudent() (the rating queue returns "signed out" instead of redirecting), sign-in steps require the
  step before; input through Zod (or a positive-integer id). No client file imports the database client.
- RLS and grants: the PGlite stub now grants the browser roles everything by default, as Supabase does; a test
  proves the migrations take it all back (every table, view, sequence and function, including later ones).
- Students never get a score: nothing student-side reads total_score or means; a submitted form returns no
  answers. The SAO never sees one student's answers: Records shows form status only.
- **Fixed:** with 1 or 2 counted forms, item means and comments could be tied to a student via Records. Now
  hidden under 3 forms (docs/DECISIONS.md 70), with tests.
- Checked, no change needed: Turnstile verified on the server after wrong tries, lockouts, httpOnly session
  cookies, constant-time secret checks, security headers, no user-chosen redirect targets, service worker
  caches the shell only (production e2e), /dev pages 404 in production, PDF/CSV downloads logged and no-store.

## Practice reset for imports — 2026-12-09
- **`pnpm practice:reset-imports`** (`supabase/practice/reset-imports.sql`):
  - deletes the imported records, periods and forms;
  - keeps colleges, programs, semesters, SAO accounts and 2FA, settings, problem reports and the audit log;
  - refuses more than 200 students, like the other practice resets.
- **Tests:** a PGlite test in `tests/db/practice.test.ts`.

## Authenticator QR readable on Android — 2026-12-08
- `/admin/setup-2fa` shows LEAF's own QR (`src/lib/auth/qr.ts`, `qrcode`):
  - bigger squares, always black on white, with a white border;
  - Supabase's was too dense and small for Microsoft Authenticator on Android (DECISIONS 77).
- **Tests:** a unit test decodes the QR (jsqr). The SAO sign-in e2e scans it at the size the page shows.

## SAO side responsive, collapsible sidebar — 2026-12-06
- **Shell** (`components/sao/AdminShell.tsx`, `Sidebar.tsx`, `nav-state.ts`):
  - wide screens: collapse to an icon rail, remembered in a cookie;
  - below 1024px: a slide-in menu behind ☰ in the top bar.
- **Pages:** the top bar wraps, and padding, filters, grids and tab bars adapt. DataTable shows cards on phones
  (DECISIONS 76).
- **Checked:** every SAO page at 390, 768, 1024 and 1440px against the test project. No page scrolls sideways.
- **Tests:** unit tests for the cookie. The SAO first-sign-in e2e now collapses and expands the sidebar and
  opens and closes the phone menu.

## Consolidated Report matches the SAO's template — 2026-12-06
- **College PDF** (`src/modules/reports/college-pdf.tsx`, `pdf-common.tsx`), as in
  docs/templates/SAST-CONSOLIDATED-REPORT-TEMPLATE.md:
  - the letterhead now has the CTU seal, the Bagong Pilipinas logo, the address and SAO contacts, and
    STUDENT AFFAIRS OFFICE;
  - the rankings strip is at the foot of every page;
  - the college name is in large type, and the semester reads "2026-2027 (1st Semester)" (`reportSemesterLabel`);
  - the column headings are "Ref. No." and "Names of Instructors";
  - only the Overall VD cell is yellow (DECISIONS 75).
- **Instructor PDF:** the same letterhead and footer, and a part heading no longer sits alone at the foot of a
  page.
- **Images:** `python scripts/gen-report-images.py` writes `src/modules/reports/report-images.ts`.
- **Still from the SAO:** the signatories' names, and whether the mobile number on the contacts line is theirs.

## CI and the typecheck hook — 2026-12-06
- `.github/workflows/ci.yml`: on every push and pull request, typecheck, lint and unit tests; then a local
  Supabase (Postgres, Auth, REST only) with `.env.local` written from `supabase status`, the full Playwright
  run, and the production-build PWA and report tests. Not run yet: the repo has no GitHub remote.
- `.claude/settings.json` + `.claude/hooks/typecheck.mjs`: after Claude edits a .ts/.tsx file, `pnpm
  typecheck` runs (about 5 s); type errors go straight back to Claude, a clean run is silent.

## Supabase test project connected — 2026-12-06
- "LEAF-Ctu Danao" (Singapore, Postgres 17) linked; all 11 migrations applied cleanly with
  `supabase db push --remote`. `pnpm db:types` now reads the hosted project.
- Checked live: the publishable key gets "permission denied" on every table and function.
- **Fixed:** new Supabase projects give the server role (service_role) no table access by default, so it was
  refused everywhere. Migration 12 grants it row access (select/insert/update/delete, no truncate) on every
  table, view and sequence, now and for later ones. The PGlite stub now behaves like a new project, and a test
  checks the grants and runs a function as service_role. Applied live; the seed (sample colleges) loaded.
- Still to do: the first SAO account and the live e2e run.

## SAO shell rearranged — 2026-12-06
- **Sidebar:** destinations in groups (Dashboard; Data: Imports, Records; Evaluation: Evaluation Periods,
  Progress; Results: Results, Reports; Support: Problem Reports, Settings), from `SAO_NAV_GROUPS` in
  `src/components/sao/nav.ts`. At the bottom: the signed-in SAO (links to Settings) and Sign out.
- **Top bar:** the active period and its status (`PeriodBadge`, links to Evaluation Periods), from
  `AdminTopBar`. `activePeriod()` is wrapped in React `cache()` so it runs once per request.

## Notifications — 2026-12-06
- **Bell:** top right of My Forms, Report a Problem, Profile and My Receipt, with a dot for unread messages.
  `/notifications` lists them (marked read on opening) and has the "Phone reminders" card. The card shows one
  of: on, off, blocked, iPhone needs Home Screen, unsupported, not set up.
- **Phone pushes** (web push, VAPID): `src/app/sw.ts` shows them; a tap opens LEAF on the right page.
  - Messages: "open", "2 days left", "last day", the SAO's manual reminder. The "receipt ready" note is
    bell only.
  - Only to students with forms left; counts and dates only.
- **Jobs and actions:**
  - `/api/cron/reminders` runs at 08:00 Manila.
  - Opening a period writes "open" at once (pushed by day).
  - Progress has **Send a reminder** (every 6 h at most, audited `notify.remind`).
- **Logout:** unsubscribes this phone and deletes all the student's subscriptions. A sign-in reset deletes
  them too (trigger).
- **Migration `20261206000014_notifications.sql`:** `push_subscriptions` and `student_notifications`.
  New env: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a generated pair is in
  `.env.local`; CI makes its own).
- **Tests:**
  - 13 unit tests (wording has no names, Manila days, who gets what, 6-hour limit, the card's states);
  - 5 PGlite tests (once per key, link checks, cascades, reset forgets phones, shared phone);
  - e2e: the bell dot after the last form, the list, the dot clearing.
- **To check by hand:** real pushes on an Android phone and an iPhone, on the deployed site.

## CTU seal icons — 2026-12-06
- The browser tab icon (`src/app/favicon.ico`, 16/32/48 px) and the PWA icons (`public/icons/`: 192 and 512
  "any" with see-through corners, a 512 maskable on white within Android's safe circle, and the 180 px iPhone
  icon on white) are the CTU seal, replacing the leaf.
- Made by `python scripts/gen-icons.py` from the seal photo in Design/: cut to a circle and reduced to 256
  colours (16-95 KB each).
- A phone that already installed LEAF may keep the old icon until it is reinstalled.

## Light and dark mode — 2026-12-06
- **Choices:** System (default), Light or Dark.
  - Students choose on Profile > Appearance; the SAO in the sidebar's bottom card (Theme).
  - Sign-in pages follow the saved choice or the system.
- **Colours:** a dark palette for each side in `scripts/gen-tokens.mjs`. The generated CSS applies dark on screen
  for `html[data-theme="dark"]` or a dark system setting; print stays light.
- **How the choice is kept:** cookie `leaf-theme`, applied by an inline script before the first paint
  (`src/lib/theme.ts`); `<ThemeSwitch>` in `src/components/ui/`.
- **Other changes:**
  - The drawer backdrop is now a black wash (it used `inverse`, which is light in dark mode).
  - The phone status bar colour follows the system setting.
- **Tests:**
  - `tests/unit/tokens.test.ts`: 78 contrast checks (WCAG AA) over both sides in both modes, plus the
    print-stays-light rule;
  - `src/lib/theme.test.ts`;
  - e2e `theme.spec.ts`: system dark, a saved choice on both sides, a bad cookie, the switch with reload.

## Completion receipt — 2026-12-06
- **Student:** `/receipt` (from the Done screen, My Forms when all done, and Profile).
  - Shows name, Student ID, section, the period, each class with its submission time, and a code
    `LEAF-XXXX-XXXX`.
  - Print and Download PDF appear only when every form that counts is submitted. Before that the page is a
    checklist with no code.
  - `/receipt/pdf` (A5, react-pdf) sends anyone not finished back to `/receipt`.
  - The Done screen no longer says "Nothing to print".
- **SAO:**
  - "Check a Receipt" (`/admin/receipts`, sidebar > Support) takes the Student ID and code and answers matches,
    does not match, or not complete now; each check is audit-logged (`receipt.check`).
  - The Records student drawer shows the completion line and code.
- **Code:** HMAC-SHA256(`RECEIPT_SECRET`, period:student:submitted response ids), recomputed, never stored; a void
  changes it. New env var `RECEIPT_SECRET` (in `.env.example`, CI and the local `.env.local`).
- **Migration `20261206000013_student_receipt.sql`:** `student_receipt(student)`, which works after the period
  closes. No scores.
- **Tests:**
  - 21 unit tests (code, parse, view rules 0/1/4 of 5, not-my-class, void, the SAO verdicts, the PDF text);
  - 6 PGlite tests;
  - e2e in rating.spec: no receipt, Print or PDF before the form is submitted (the PDF address redirects),
    then the receipt, its code and the PDF after.
- **To apply on the test project:** `pnpm supabase db push --remote` (migration 13).

## All 10 phases built. Waiting on Supabase
- Create the project, put its keys in `.env.local`, `pnpm supabase db reset`, `pnpm db:types`.
- Create the first two SAO accounts (`pnpm admin:create`), then run the live e2e tests (they skip until then).
- From the SAO: the confirmed questionnaire wording, their letterhead and signatories for the PDF, the open
  questions in docs/SPEC.md.
