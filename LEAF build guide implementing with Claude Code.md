# LEAF build guide: implementing with Claude Code

Dec 5, 2026 · @CarlosGwapo

Build LEAF in 11 phases with Claude Code, one phase per session, using the Stitch HTML as the visual reference and the SAST reference doc as the rulebook. Nothing is built yet; this is the plan to start from.

## What the Stitch folder holds

The folder has 26 screens as self-contained Tailwind HTML (`code.html`, Tailwind loaded from a CDN with the colour tokens inline) plus one design-system file per side. There are no PNG screenshots, and the `components/` sticker sheets both design-system files mention were not exported.

| Side | Design system | Screens | LEAF module |
| --- | --- | --- | --- |
| Student | `leaf_m3_design_system.md`: Material 3, primary #6750A4, Roboto, 390 px phone frame, bottom nav | sign\_in, activate\_account, forgot\_password | Sign in / first sign-in |
| Student |  | my\_forms | My forms |
| Student |  | rating\_form\_part\_i, rating\_form\_in\_progress, rating\_form\_select, rating\_form\_scale, rating\_form\_management, rating\_form\_comments | Rating form (6 variants of the same screen) |
| Student |  | submitted | Done |
| Student |  | report\_a\_problem, privacy\_notice, profile | Report a problem, Privacy notice, Profile |
| SAO | `leaf_sao_design_system.md`: Slate, primary #7B50D9, Inter + JetBrains Mono, 1440 px with 240 px sidebar | admin\_login, setup\_2fa | SAO sign-in |
| SAO |  | dashboard | Dashboard |
| SAO |  | imports, records | Imports, Records |
| SAO |  | evaluation\_periods | Sessions |
| SAO |  | progress | Progress |
| SAO |  | results, instructor\_detail | Results |
| SAO |  | reports | Reports (PDF) |
| SAO |  | problem\_reports, settings | Problem reports, SAO accounts |

Pick one rating-form variant before building. `rating_form_part_i` fits the spec best: 5-4-3-2-1 buttons per item, an "x of 10 rated" counter, and Management / Performance / Personality / Review tabs.

## Missing screens and design fixes

The designs cover the main path. These screens are missing, and Claude Code can build them in the same style from the nearest existing screen, so none of them blocks the start.

### Student screens missing

- **Activate step 2 of 2:** confirm name and section, privacy consent, set password. Only step 1 exists.
- **Review screen** before Submit. The Review tab exists on `rating_form_part_i`, the screen does not.
- **Parts II and III** of the rating form. Same template as Part I with different items.
- **"Not my class"** action on My forms or the rating form.
- **All forms done** state (the `submitted` screen is per form).
- **Change password** (Profile has the button only).
- **Offline page, iPhone "Add to Home Screen" tip,** and the session-expired prompt.
- **No open period / no classes** empty states on My forms, and the period-closed message on the form.
- **Lockout and Turnstile** states on sign-in.

### SAO screens missing

- **Period detail:** choose colleges, "N classes would be rated" preview, open, close warning ("N students still have forms left"), cancel.
- **Import review:** the "same one?" questions and the Publish step; templates for loading workbooks and irregular class lists.
- **Record edit drawers:** student edit with reset sign-in and void responses (reason required); a Subjects tab in Records.
- **Progress drill-down:** per-section roster and the copyable class-mayor section link.
- **Settings:** student sign-in method (birthdate or last name), add-admin form, reset another admin's 2FA, audit log viewer.
- **Problem report detail** and the SAO forgot-password flow.
- **The PDF itself:** `reports` shows an on-screen preview; the long-bond PDF layout still needs a design or a sample.

### Fixes to the existing designs

- **Forgot password (student)** sends an email link. The spec uses Student ID + birthdate, because students may not have a working CTU email. Rebuild it as the activation flow.
- **Part names and item count:** `instructor_detail` says "Teaching Effectiveness / Class Management / Professionalism" and 24 items. Use Management / Performance / Personality and 30 items (10 per part).
- **Placeholder text:** "3 of 6 done baseline" on sign-in, activate and privacy notice is Stitch filler. Remove it.
- **Privacy notice** says instructors receive feedback after grades are posted. Under the spec the SAO hands colleges PDF reports; reword it once the SAO confirms.
- **Settings roles** (Lead Admin, Data Staff, Coordinator, Support) imply sub-roles. Treat them as display labels; every SAO has the same rights.
- **`submitted/code.html` is 1 MB** because of an embedded base64 image. Strip the image before Claude Code reads the file.
- **Evaluation Periods vs Sessions:** the design has one period per semester; the spec has sessions per department. Simplest: one period per semester, with the colleges chosen on the period.

## Stack choice

Recommendation: **Next.js (App Router) + TypeScript + Supabase**, the same base as the SURI reference. The rest of the stack stays as planned: Tailwind, Zod, SheetJS, @react-pdf/renderer, and a PWA service worker (Serwist instead of vite-plugin-pwa).

|  | Next.js + Supabase | React (Vite) + Supabase |
| --- | --- | --- |
| Spec rule "browser never talks to the database" | Server actions with the service-role key, RLS on with no policies | Every read and write becomes an Edge Function, or you write RLS policies for direct reads |
| Student session (ID + password, httpOnly cookie, not Supabase Auth) | Built into server code | A custom Edge Function auth layer |
| PDF reports | Route handler renders @react-pdf on the server | Edge Function (Deno) or client-side rendering |
| Reference code Claude Code can copy patterns from | Yes, the whole SURI repo | Only the database and scoring logic |
| Hosting | Vercel | Any static host + Supabase Edge Functions |
| PWA | Serwist | vite-plugin-pwa |

Vite still works, but it moves all server logic into Edge Functions and loses the ready reference. The rest of this guide assumes Next.js. With Vite, phases 1 to 10 stay the same, but each server action becomes a Supabase Edge Function.

## Project setup on Windows

Keep the code outside OneDrive. OneDrive syncing `node_modules` and `.next` slows everything and can lock files mid-build.

1. Install [Git for Windows](https://git-scm.com/downloads/win) (Claude Code uses its Git Bash for shell commands), Node.js 22 LTS, and Docker Desktop (for the local Supabase stack).
2. Install Claude Code in PowerShell: `irm https://claude.ai/install.ps1 | iex`, then run `claude` once and sign in. Or use the Claude desktop app's Code tab.
3. Create the repo next to the reference: `C:\Users\Carlos\CTU-DANAO\leaf`, then `git init` and a private GitHub repo.
4. Copy the designs in, read-only: `design\stitch\student\` (from `stitch_ctu_danao_leaf_portal`) and `design\stitch\sao\` (from `stitch_leaf_sao_admin_portal`).
5. Add `docs\SPEC.md`: export the [SAST reference doc](https://claude.ai/artifact/8ppWGxMS5UUaoteYPJN32s) as Markdown so Claude Code can read the rules offline.
6. Paste the CLAUDE.md below at the repo root.
7. Start Claude Code in the repo (`cd C:\Users\Carlos\CTU-DANAO\leaf` then `claude`) and run Phase 0.

Working habits that pay off on a project this size:

- **One phase per session.** Run `/clear` between phases so old context doesn't leak in; CLAUDE.md and the docs carry the memory.
- **Plan first.** Switch to Plan mode (or type /plan), paste the phase prompt, read the plan, then let it build.
- **Commit after every phase** that passes its checks, so a bad step is one `git reset` away.
- **Let it reference SURI:** add the reference folder with `/add-dir C:\Users\Carlos\CTU-DANAO\SURI-CTU-Danao-Faculty-Assessment-System` when a phase says to copy a pattern.

### Using Claude Code in VS Code

The VS Code extension gives Claude Code a chat panel inside the editor, with side-by-side diffs and plans you can comment on. Everything in this guide works the same there.

1. **Install:** in VS Code press Ctrl+Shift+X, search "Claude Code" (publisher Anthropic), Install, then sign in with your Claude account. Also install the standalone CLI from step 2 above, so `claude mcp add` and `claude` work in VS Code's terminal.
2. **Open the repo folder:** File > Open Folder > `C:\Users\Carlos\CTU-DANAO\leaf`. Open the Claude panel with the Spark icon (top right of an open file, or the left Activity Bar), or click "Claude Code" in the status bar.
3. **Pick the mode at the bottom of the prompt box:**
   - **Plan** at the start of every phase. VS Code opens the plan as a Markdown file you can comment on before Claude starts.
   - **Accept edits** or **Auto** for scaffolding and UI work.
   - **Manual** for sign-in, sessions, scoring and RLS code, so you review every diff before it lands.
4. **Point at files with @:** type `@design/stitch/student/my_forms/code.html` in the prompt, or select lines in a file and press Alt+K to insert a reference. Drag or paste a Stitch screenshot into the prompt box to attach it.
5. **One conversation per phase:** start a new conversation from the panel instead of continuing the last one. Use `/compact` if a phase runs long.
6. **Run the app in VS Code's terminal** (Ctrl+` ):  `pnpm dev`in one terminal,`pnpm supabase start\` once per day. Claude can run commands itself; keep the dev server in your own terminal so you can watch it.
7. **Handy extensions:** Tailwind CSS IntelliSense, ESLint, Prettier, and Playwright Test for VS Code (run and debug the end-to-end tests from the Testing sidebar).

Prompts with `/add-dir`, `/security-review`, `/code-review` and `/hooks` work in the panel's prompt box too; type `/` to see them all.

## CLAUDE.md

Claude Code reads this file at the start of every session. Keep it short and update it at the end of each phase (the phase prompts ask it to).

```markdown
# LEAF - CTU Danao Faculty Assessment

LEAF (Learner Evaluation and Assessment of Faculty) is a SAST-only site:
students rate their instructors; the Student Affairs Office (SAO) runs it.
Rules live in docs/SPEC.md. Designs live in design/stitch/. Read both before
changing a feature.

## Roles (only two)
- Student: mobile-first PWA. Signs in with Student ID + password. First
  sign-in and forgot password use Student ID + birthdate. Custom session
  (signed httpOnly cookie), NOT Supabase Auth.
- SAO admin: desktop web under /admin. Supabase Auth email + password,
  mandatory TOTP 2FA (aal2), must choose own password on first sign-in.
- Instructors have no login. They are records that get rated.

## Stack
Next.js (App Router, server actions) + TypeScript strict, Supabase Postgres,
Tailwind 4, Zod, SheetJS (imports), @react-pdf/renderer (reports),
Serwist (PWA), Vitest (unit), Playwright (e2e). Package manager: pnpm.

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
  (11-20), III Personality (21-30). Scale 5..1. Optional comment.
- Part means rounded half up to 2 decimals; overall mean rounded UP to
  2 decimals. Verbal description: O >= 4.20, VS >= 3.40, S >= 2.60,
  F >= 1.80, else U. Flagged = S or lower.
- Scoring is pure functions with unit tests. Do not change cut-offs
  without updating the tests and docs/SPEC.md.

## Design
- Student UI: design/stitch/student/ (Material 3, primary #6750A4, Roboto,
  390px frame, bottom nav: My Forms, Report a Problem, Profile).
- SAO UI: design/stitch/sao/ (Slate, primary #7B50D9, Inter + JetBrains
  Mono for numbers, 240px sidebar, 1440px).
- Tokens live in src/styles/student.css and src/styles/sao.css (@theme).
  Never hard-code hex colours in components.
- The Stitch HTML is a visual reference: rebuild it as React components,
  do not paste it. Ignore its sample names and numbers.
- Do not read design/stitch/student/submitted/code.html in full (large).

## Layout
src/app/(student)/...   student pages
src/app/admin/...       SAO pages
src/modules/<feature>/  logic per feature (sast, imports, periods, ...)
src/components/student, src/components/sao, src/components/ui

## Commands
pnpm dev | pnpm test | pnpm test:e2e | pnpm lint | pnpm typecheck
supabase start | supabase db reset | supabase migration new <name>

## Definition of done for any change
typecheck, lint and unit tests pass; new logic has tests; CLAUDE.md
and docs/PROGRESS.md updated if behaviour changed.
```

## Feeding the Stitch designs to Claude Code

The Stitch HTML is already Tailwind, so Claude Code can read it directly and turn it into components. Three things make it work well.

1. **Tokens first, screens second.** Phase 0 turns the `tailwind.config` block in each `code.html` and both design-system files into two Tailwind 4 `@theme` files (student and SAO). After that, every screen uses tokens like `bg-primary` instead of hex codes, and the two sides can't drift.
2. **Give screenshots too.** Claude Code reads images. In Stitch, export a PNG of each screen into the same folder as its `code.html` (`screen.png`), or open the HTML in a browser and screenshot it. The HTML gives exact classes; the picture shows what it should look like.
3. **One screen per prompt, named by path.** Point at the exact file, say what to keep and what to replace with real data:

```text
Build src/app/(student)/forms/page.tsx from
design/stitch/student/my_forms/code.html (and screen.png).
Match layout, spacing and tokens. Replace sample data with
getMyForms() from src/modules/forms. Drop the "vs yesterday" deltas
and the Offline badge (not in the spec). Reuse components from
src/components/student; create new ones there if missing.
Then open it at 390px in the browser and compare with screen.png.
```

For a missing screen, name the nearest existing one as the style source: "Build the Review screen in the style of `rating_form_part_i`, listing all 30 answers grouped by part with Edit links, then Submit."

To let Claude Code check its own work visually, add the Playwright MCP server (`claude mcp add playwright -- npx @playwright/mcp@latest`). It can then open the page, screenshot it at 390 px or 1440 px, and compare with the design.

## Supabase setup

Build against a local Supabase on your PC, and push the same migrations to a hosted project only when deploying. Nothing touches real student data until the deploy step.

1. **Local stack:** `pnpm add -D supabase`, then `pnpm supabase init` and `pnpm supabase start` (needs Docker Desktop running). It prints the local URL, anon key and service-role key.
2. **Hosted projects:** create `leaf-staging` and later `leaf-prod` at supabase.com, region Southeast Asia (Singapore). Link with `pnpm supabase link --project-ref <ref>`.
3. **Auth settings (hosted):** turn off public sign-ups, turn on TOTP MFA, set the site URL to the deployed domain. Only SAO accounts use Supabase Auth.
4. **Migrations:** Claude Code writes every table, index, function and RLS switch as files in `supabase/migrations/`. Apply locally with `pnpm supabase db reset`, to hosted with `pnpm supabase db push`.
5. **Secrets in `.env.local`** (never committed; add `.env*` to `.gitignore`):

| Variable | Used for |
| --- | --- |
| NEXT\_PUBLIC\_SUPABASE\_URL | Project URL |
| SUPABASE\_SERVICE\_ROLE\_KEY | Server-only database client |
| STUDENT\_SESSION\_SECRET | Signing the student session cookie |
| BIRTHDATE\_PEPPER | HMAC key for stored birthdates |
| TURNSTILE\_SITE\_KEY, TURNSTILE\_SECRET\_KEY | Captcha after failed sign-ins |

6. **First SAO account:** Phase 3 adds `scripts/create-admin.mjs` (like the reference's `create-superadmin.mjs`). Run it once per environment, then create a second SAO from Settings so a lost phone can't lock everyone out.
7. **Supabase MCP (optional):** lets Claude Code inspect tables and run read-only queries. Add it read-only and scoped to staging, never prod:

```text
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=<staging-ref>&read_only=true"
```

## Build phases and prompts

The order puts the risky, rule-heavy parts (schema, scoring, sign-in) before the screens that depend on them. Each phase ends with something you can open and check. Start every phase in a fresh session, in plan mode, by pasting its prompt.

| Phase | Builds | You can check |
| --- | --- | --- |
| 0 | Scaffold, tokens, UI kit | Both themes render a sample page |
| 1 | Database schema and seed | `supabase db reset` runs clean |
| 2 | Scoring module | Unit tests pass on known examples |
| 3 | SAO sign-in, 2FA, admin shell | You can sign in with an authenticator app |
| 4 | Imports and Records | A sample Excel imports with errors shown |
| 5 | Evaluation periods | Open and close a period |
| 6 | Student sign-in | Activate a student from the import |
| 7 | My forms, rating form, submit | Rate a class end to end on a phone |
| 8 | PWA and offline answers | Install on Android, rate in airplane mode |
| 9 | Dashboard, Progress, Problem reports, Settings | Live counts while a test student rates |
| 10 | Results, Instructor detail, PDF reports | PDF per college matches hand calculation |

### Phase 0: scaffold, tokens, UI kit

```text
Read CLAUDE.md, docs/SPEC.md, and both design-system files in
design/stitch/student/ and design/stitch/sao/.
Set up a Next.js App Router project with TypeScript strict, Tailwind 4,
pnpm, ESLint, Prettier, Vitest and Playwright. Create
src/styles/student.css and src/styles/sao.css as Tailwind @theme files
with every colour, font, radius and spacing token from the two design
systems (take exact values from the tailwind.config blocks in the
code.html files). Load Roboto, Inter and JetBrains Mono with next/font.
Build the shared pieces both sides need, matching the Stitch HTML:
student: AppBar, BottomNav, Card, PillButton, TextField, StatusChip;
sao: Sidebar (9 items from dashboard/code.html), TopBar, StatCard,
DataTable, Badge (O/VS/S/F/U colours), Button, Input.
Add /dev/kit showing every component on both themes.
Add pnpm scripts: dev, test, test:e2e, lint, typecheck. Commit.
```

### Phase 1: database schema and seed

```text
Read docs/SPEC.md (data model, accounts, sessions sections).
With the SURI reference added (/add-dir), study its
supabase/migrations for the SAST tables only, and write LEAF's schema
as new migrations: colleges, programs, sections, instructors, subjects,
classes (instructor+subject+section+semester), students (birthdate_hash,
claimed_at, consent_at, password_hash, session_version), enrolments,
semesters, evaluation_periods (+ period_colleges, period_classes frozen
at open, class snapshots at close), questionnaire_items (30 rows),
responses (one per student per class), answers, comments,
not_my_class, problem_reports, admins (linked to auth.users,
must_choose_password), audit_log, login_attempts, settings.
Enable RLS on every table with no policies. Add unique constraints
that enforce: one response per student per class per period; one
period per class per semester. Seed the 30 items from SPEC.md and
sample colleges. Create src/lib/db/server.ts (service-role client,
server-only). Generate TypeScript types. Run supabase db reset and
fix until clean. Write docs/DATA-MODEL.md with a table list.
```

### Phase 2: scoring module

```text
Build src/modules/sast/ as pure TypeScript with no database calls:
instrument.ts (30 items, 3 parts, scale labels incl. short phone
labels of 9 chars or fewer), scoring.ts (part means rounded half up
to 2 decimals, overall mean rounded UP to 2 decimals, verbal
description O>=4.20, VS>=3.40, S>=2.60, F>=1.80, else U, flagged = S
or lower), and aggregate.ts (per class, per instructor across classes,
per college). Write the tests first in Vitest: boundaries (4.195,
4.20, 3.399...), all-5s, all-1s, one missing answer rejected, a
multi-class instructor. Use docs/SPEC.md rules exactly; if SPEC.md
is unclear, stop and ask me instead of guessing.
```

### Phase 3: SAO sign-in, 2FA and admin shell

```text
Build the SAO sign-in flow from design/stitch/sao/admin_login and
setup_2fa using Supabase Auth: email + password, then mandatory TOTP
(enroll on first sign-in, verify every sign-in, require aal2), then
choose own password (12+ chars) if must_choose_password. Split the
Stitch screens into separate steps as SPEC.md describes. Write
requireAdmin() in src/lib/auth/admin.ts (session, in admins table,
aal2, password chosen) and use it in the /admin layout and every
action. Lockouts per SPEC.md using login_attempts. 30-min idle
timeout. Add scripts/create-admin.mjs (service key, temp password).
Build the /admin shell (sidebar, top bar, active period pill) from
dashboard/code.html with an empty Dashboard. Playwright test: sign in
with a generated TOTP and reach the dashboard; a non-admin user is
refused.
```

### Phase 4: Imports and Records

```text
Build /admin/imports from design/stitch/sao/imports. Dataset types:
Students (with birthdate), Instructors, Subjects, Classes, Irregular
enrolments. Parse CSV/XLSX in the browser with SheetJS, validate each
row with Zod (shared schema in src/modules/imports), show the
Validation Preview with row errors, then upload only valid rows to a
server action that writes in one transaction and records import
history. Add the "same one?" step: when a name closely matches an
existing instructor or subject, ask whether to merge. Birthdates are
HMAC-hashed on the server. Offer downloadable CSV templates.
Then build /admin/records from records/code.html with tabs Instructors,
Students, Subjects, Colleges & Programs, Classes: search, filter,
paginate, add/edit drawer, delete only when SPEC.md allows. Student
edit: correct name/birthdate, reset sign-in, void responses with a
required reason. Log every change to audit_log. Unit-test the
validators; add sample files in tests/fixtures.
```

### Phase 5: evaluation periods

```text
Build /admin/periods from design/stitch/sao/evaluation_periods.
One period per semester; the SAO picks which colleges it covers.
Draft shows "N classes would be rated". Open freezes the class list
into period_classes. Close (manual or at end date via a scheduled
job) warns how many students still have forms left, then snapshots
teacher name, rank, college, course code and section per class.
Cancel only while no form has been submitted. Only one open period at
a time. Show the active period in the sidebar pill. Tests for each
state change, including the closing snapshot.
```

### Phase 6: student sign-in

```text
Build the student auth flow from design/stitch/student/sign_in and
activate_account. Activate: step 1 Student ID + birthdate (month/day/
year dropdowns) checked against the HMAC hash; step 2 (new screen in
the same style) confirm name and section, privacy consent, set
password (8+ chars, letters, not the student ID). Forgot password
reuses the same ID + birthdate check, NOT email (rebuild
forgot_password/code.html accordingly). Sign in with ID + password.
Session: signed httpOnly cookie with session_version, 2h idle, 12h
cap, logout bumps session_version. Write requireStudent(). Lockouts
and Turnstile per SPEC.md. Respect the settings flag that switches
birthdate to last name. Remove the Stitch placeholder text. Build
privacy_notice and profile (with change password). Playwright: import
a test student, activate, sign out, sign in, forgot password.
```

### Phase 7: My forms, rating form, submit

```text
Build My forms from design/stitch/student/my_forms: classes in the
open period for this student grouped by instructor, status Not
started / In progress / Done, closing time in Manila time, bottom bar
"3 of 5 forms done" with Continue. Add "Not my class" (remove/restore
while unsubmitted). Build the rating form from rating_form_part_i:
one screen per part (I, II, III), 5-4-3-2-1 buttons with short labels,
"x of 10 rated", tapping an answer scrolls to the next unanswered
item, autosave each tap through a queue (one request at a time,
retry). Then a Review screen (new, same style) with all 30 answers
and an optional comment, then Submit (server checks all 30 answered,
period open, student enrolled; locks the response). Done screen from
submitted/code.html (strip the embedded image, use a small SVG) and an
all-done state. Never show the score. Empty states for no open
period and no classes. Playwright on a 390px viewport: rate one class
end to end.
```

### Phase 8: PWA and offline answers

```text
Make the student side an installable PWA with Serwist: manifest
(name LEAF, icons 192/512/maskable, standalone, theme #6750A4,
start_url /forms), service worker caching only the app shell, never
sign-in pages or any response with student data. Offline page per
SPEC.md. Install button via beforeinstallprompt on Android, a one-time
Share > Add to Home Screen tip on iPhone. Save every answer to
IndexedDB first (key: student+period+class), sync the queue when
online, merge with server answers on reopen, disable Submit offline,
clear local drafts on submit and logout, keep drafts if the session
expires offline. Playwright: go offline mid-form, answer, go online,
confirm answers reached the server.
```

### Phase 9: Dashboard, Progress, Problem reports, Settings

```text
Build /admin dashboard, progress, problem-reports and settings from
the matching folders in design/stitch/sao/. Dashboard: active period,
forms submitted, completion rate, flagged instructors (S or lower,
only after close or marked provisional), completion by college,
unsolved problem reports; when no period is open, show the next step
(import, create period, see results). Progress: by college, section
and instructor, counts only, sections furthest behind first, a
per-section roster (not signed in / not started / in progress / done)
and a copyable class-mayor link (/login?s=<section>); refresh every
minute; export reminder list CSV. Student Report a problem screen
(from report_a_problem, max 5 per hour, records the page it came from)
and the SAO list with detail and Mark resolved. Settings: SAO
accounts (add with temp password, reset another admin's password/2FA,
remove; keep at least 2), own profile and password, student sign-in
method setting, audit log viewer. Drop the role labels' permissions:
every SAO has the same rights.
```

### Phase 10: Results, Instructor detail, PDF reports

```text
Build /admin/results and instructor detail from design/stitch/sao/
results and instructor_detail, using src/modules/sast aggregate.ts
only (no maths in components). Results: per instructor Part I-III
means, overall mean, O/VS/S/F/U badge, filters by college/program,
flagged-only filter, sort, export CSV; while a period is open show a
clearly marked provisional view with no PDF. Instructor detail: use
the real part names (Management, Performance, Personality), all 30
item averages, respondents and response rate, comments unnamed, per
class breakdown. Reports: the per-college SAST Consolidated Report
as a PDF with @react-pdf/renderer on long bond paper (8.5x13 in),
rendered in a route handler, plus a per-instructor PDF; log each
download. Test: seed known answers, check the PDF numbers equal a
hand-calculated spreadsheet in tests/fixtures.
```

## Testing and deploying

Tests are written inside each phase; this is what runs them and how LEAF goes live.

| Layer | Tool | Covers |
| --- | --- | --- |
| Unit | Vitest | Scoring, rounding, cut-offs, import validators, session signing |
| Database | SQL tests via `supabase test db` | RLS on everywhere, anon key reads nothing, unique constraints |
| End to end | Playwright (390 px and 1440 px) | Activate, rate, submit, offline sync, SAO sign-in with TOTP, import, open/close, PDF |
| Manual | A low-end Android phone on mobile data | Install, airplane mode mid-form, lab PC shared sign-in |
| Review | Claude Code `/security-review` and `/code-review` | Auth, session cookie, admin checks, data leaks |

Automate the checks so Claude Code can't skip them:

- **GitHub Actions** on every push: `pnpm typecheck`, `pnpm lint`, `pnpm test`, and Playwright against a local Supabase.
- **A Claude Code hook** (`/hooks`, PostToolUse on edits) that runs `pnpm typecheck` so type errors surface immediately.

### Deploy

1. Push the repo to GitHub and import it in Vercel. Set the environment variables from the Supabase section for Preview (staging Supabase) and Production (prod Supabase).
2. `pnpm supabase db push` to staging, run `scripts/create-admin.mjs`, then a pilot with one section on staging.
3. Point a CTU subdomain at Vercel (ask MIS), set it as the Supabase site URL, and turn on Turnstile for that domain.
4. Push migrations to prod, create two SAO accounts, import the real student list, and open the first period.
5. Back up: Supabase daily backups are on paid plans; on the free plan, schedule a `pg_dump` before opening and after closing each period.

### Hardening prompt (run before the pilot)

```text
Audit LEAF against docs/SPEC.md and CLAUDE.md hard rules. Check every
server action and route for requireAdmin()/requireStudent() and Zod
validation; confirm no client code imports the service-role client;
confirm RLS is on for every table with an SQL test using the anon
key; confirm no page or API shows a student their score or the SAO an
individual student's answers; check lockouts and Turnstile; check the
service worker never caches student data. Run /security-review.
List findings with file:line, fix the real ones, add tests for each.
```

## Sources

- [SAST reference: roles, accounts and features](https://claude.ai/artifact/8ppWGxMS5UUaoteYPJN32s)
- [Claude Code setup (Windows install, Git for Windows)](https://code.claude.com/docs/en/setup)
- [Supabase MCP server](https://supabase.com/docs/guides/ai-tools/mcp)
- Stitch exports in `C:\Users\Carlos\OneDrive\Documents\LEAF- REQUIEMENT` (26 screens, 2 design-system files)
