# SAST reference: roles, accounts and features

Dec 5, 2026 · @CarlosGwapo

> Exported from the Claude Doc "SAST reference: roles, accounts and features"
> (https://claude.ai/artifact/8ppWGxMS5UUaoteYPJN32s). That doc is the source; re-export when it changes.
> LEAF naming: the doc's "sessions" are LEAF's **evaluation periods** (one per semester, colleges chosen on the
> period), "departments" are **colleges**, and "offerings" are **classes**. See docs/DECISIONS.md.

This is the SAST part of the SURI faculty assessment app (QCE + SAST), pulled out as a blueprint for a SAST-only website. Everything QCE-specific (SET form, regulars, SEF, student PDF printouts) is left out, and accounts are cut down to two roles: Student and SAO.

## What SAST is

SAST (Students' Assessment Survey for Teachers) is run by the Student Affairs Office (SAO). Students rate every instructor they have, part-timers included, one form per subject they are enrolled in.

- **Who answers:** students only. Instructors have no accounts; they are records that get rated.
- **Who is rated:** every class (instructor + subject + section) in the chosen departments, whatever the teacher's appointment status. There is no "regulars" selection in SAST.
- **Unit:** one form = one student rating one class. A teacher with two of the student's subjects gets two forms.
- **Output:** the SAO's SAST Consolidated Report, one per college, with Management, Performance, Personality and Overall means plus a verbal description (VD).
- **No paper copy:** students submit online only, nothing to print or sign.
- **No score shown to students:** the Review and Submitted screens hide the total; the database still stores it.
- **Departments in the reference:** COT, CME, COE, CEAS.

**Left out (QCE only):** the SET questionnaire, regulars/permanent selection, SEF entry by chairmen and deans, the Individual Faculty Evaluation Report, the student signed PDF packet, the Excel export, and the Dean, Office staff and Chairman accounts (their viewing moves to the SAO, who hands colleges the PDF reports).

Stack in the reference: Next.js 16 (App Router, server actions), Supabase Postgres + Supabase Auth, zod, @react-pdf/renderer, Tailwind 4, Vercel. Source files: `docs/SAST.md`, `docs/SAST-PLAN.md`, `docs/SAST-REPORT-PLAN.md`, `src/modules/sast/`, `src/lib/admin/`.

## Roles and permissions

The SAST site has two kinds of accounts: **Student** and **SAO** (admin). Instructors stay as records that get rated, with no login. Deans and college offices get their results as PDF reports from the SAO instead of logging in.

| Role | Stored as | Scope | Can do |
| --- | --- | --- | --- |
| SAO (admin) | `admins` row linked to a Supabase Auth user | All departments | Everything: imports, records, sessions (create, open, close, cancel), progress, results, PDF reports, voiding responses, staff accounts, problem reports, sign-in settings |
| Student | `students` row | Own enrolled classes | Sign in, rate their own classes in open SAST sessions, mark "not my class", report a problem |
| Instructor | record only | n/a | No login. Rated by students; results go out through the SAO's reports |

How this simplifies the reference:

- **One admin gate.** Every admin page and action just checks `requireAdmin()` (signed in, in the `admins` table, past 2FA). No `requireSao()` split, no department or program filtering, no `access.ts` rules.
- **No release step.** Results are visible to the SAO as soon as a session closes. The SAO decides when to hand each college its PDF.
- **Getting results to colleges:** the SAO downloads the per-college SAST PDF (or the instructor's page) and prints or emails it. Optionally log each download so the SAO can see which colleges were sent theirs.
- **Keep at least 2 SAO accounts**, so one lost phone doesn't lock everyone out.
- **Anonymity stays the same:** Progress shows student names and status, never answers. Reports show means, counts and unnamed comments only. Viewing one student's answers, if kept at all, is logged.
- **Optional later:** if a dean ever needs a login, add a read-only `viewer` role with `department_ids` then. Nothing in the data model blocks it.

## Account architecture

Students and staff sign in through two separate systems. Students never self-register: their accounts come from the SAO's student import, and they "claim" them. Staff accounts are only ever created by the SAO.

### Student accounts

1. **Created by import.** The SAO uploads the MIS student list (student ID, names, suffix, birthdate, program, year, section, and class enrolments for irregulars). Each row becomes an unclaimed `students` row; the birthdate is stored only as an HMAC hash keyed with a server secret (`BIRTHDATE_PEPPER`).
2. **First sign-in (claim), step 1 of 2:** student ID + birthdate (month/day/year dropdowns). If MIS can't share birthdates, the SAO switches a setting so students use their last name instead (weaker).
3. **Step 2 of 2:** the student confirms their name and section, reads the privacy notice and agrees (`consent_at`), then sets a password: 8+ characters, some letters, not their student ID.
4. **Later sign-ins:** student ID + password. The class mayor can share `/login?s=BSIT 3A Day`, which only pre-fills the section.
5. **Forgot password:** the same ID + birthdate check, so the SAO never resets passwords by hand.
6. **Session:** a signed, httpOnly cookie (not Supabase Auth). 2-hour idle timeout, 12-hour cap. Logging out raises `session_version`, which kills every copy of the session.
7. **Hijack recovery:** the SAO resets the student to unclaimed and can void the fake responses in the same step (reason required, logged).

### SAO accounts

1. **First SAO:** created with a script (like the reference's `scripts/create-superadmin.mjs`) using the service key, with a temporary password. Public sign-ups are off in Supabase.
2. **More SAO accounts:** an existing SAO adds them on Records > Accounts with an email, a display name and a temporary password to hand over. The account is flagged `must_choose_password`.
3. **First sign-in, step 1 of 3:** email + temporary password (Supabase Auth).
4. **Step 2 of 3:** set up an authenticator app (TOTP). 2FA is mandatory.
5. **Step 3 of 3:** choose their own password (12+ characters).
6. **Every request:** `requireAdmin()` checks the Supabase session, that the user is in the `admins` table (signing in alone is not enough), that they passed 2FA (`aal2`), and that they chose their own password. 30-minute idle timeout; cookies limited to `/admin`.
7. **Maintenance:** an SAO can reset another SAO's lost password or phone (new temporary password + removes 2FA factors) or remove an account. Every change is audit-logged.
8. **Emergency:** if no SAO can sign in, a script like `scripts/reset-admin.mjs` resets one.

### Sign-in security

| Who | Lockout | Extra |
| --- | --- | --- |
| Student | 5 wrong tries per student ID + device (IP) locks 15 min; per-IP limit 300 (100 without Turnstile) because labs share one IP | Cloudflare Turnstile after 3 wrong tries on a device, or 20 from one IP |
| SAO | 5 wrong passwords per email + IP, 20 per IP, or 5 wrong 2FA codes per account locks 15 min | Mandatory TOTP |

The browser never talks to the database. All reads and writes go through server code using the Supabase service role; every table has row-level security on with no policies, so a leaked anon key reads nothing.

## Module list

The SAO console has 7 modules and the student side has 6. Each row is one menu item or screen group.

### SAO (admin) modules

| # | Module | What it does |
| --- | --- | --- |
| 1 | Dashboard | Open session's progress at a glance, or the one next step for the semester (import, create session, see results); unsolved problem reports |
| 2 | Imports | Upload loading workbooks (teachers, subjects, sections, classes), the student list and irregular class lists; review, fix, publish |
| 3 | Records | Teachers, subjects, classes, students (edit, delete, reset sign-in, void responses), semesters, SAO accounts, student sign-in setting, problem reports |
| 4 | Sessions | Create a SAST draft per department(s), open, close, cancel; one current semester |
| 5 | Progress | Completion by department, section and instructor; section rosters; section links for class mayors |
| 6 | Results | Consolidated table (Mean + VD per part and Overall), flagged-only filter, instructor pages (per class, per item, comments), provisional view while open |
| 7 | Reports | Per-college SAST Consolidated Report PDF on long bond, for printing and sending to colleges |

Plus the SAO sign-in screens: login, set up authenticator, verify code, new password.

### Student modules

| # | Module | What it does |
| --- | --- | --- |
| 1 | Sign in / First sign-in | Student ID + password; first time or forgot password: ID + birthdate, confirm name and section, privacy consent, set password |
| 2 | My forms | Classes to rate grouped by instructor, status per subject, closing time, progress bar, Continue |
| 3 | Rating form | Part I, II, III, Review, comment, Submit; autosave; "not my class" |
| 4 | Done | All forms submitted confirmation, then the completion receipt (DECISIONS 71) |
| 5 | Report a problem | Short note to the SAO from any student page |
| 6 | Privacy notice | Public page, also shown at first sign-in |

## Features and modules

A SAST round runs in seven steps, all from the SAO's console, with students rating in between.

1. **Imports (SAO):** upload each department's loading workbook (teachers, subjects, sections, classes), then the student list, then class lists for irregular students. Review the import report, answer "same one?" questions, fix errors, then publish.
2. **Sessions (SAO):** create a SAST draft for chosen departments with an optional closing date. The draft previews "N classes would be rated" (every class).
3. **Open:** the classes are frozen into the session (`session_offerings`), so later record changes don't add or drop anyone mid-round. A class can be rated in only one SAST session per semester. A mistaken open session can be cancelled while no form has been submitted.
4. **Students rate:** see the student side below.
5. **Progress (SAO):** percent of students done, sections furthest behind first with a copyable section link for the class mayor, forms received per instructor, and a per-section roster (not signed in / not started / in progress / done). Counts only, never scores. Refreshes every minute.
6. **Close (SAO):** manually or at the end date. Closing warns how many students still have forms left, then freezes a snapshot of each class (teacher name, rank, department, course code, section) so later record edits don't change reports.
7. **Results and reports (SAO):** the consolidated table, instructor pages and per-college PDFs (next section). The SAO checks them and sends each college its PDF. While a session is open the SAO can peek at provisional results (marked not final, no PDF).

### Student side

- **My forms:** classes grouped by instructor, status per subject (Not started / In progress / Done), closing time in Philippine time, a bottom bar with "3 of 5 forms done", minutes left and a Continue button.
- **Rating form:** one screen per part (I Management, II Performance, III Personality), then Review. 1-5 buttons with short scale words, autosave on every tap (queued, one request at a time, retried), optional comment, then Submit. Submitted forms are locked.
- **Not my class:** a student can remove a wrongly loaded class from their list while it is open and unsubmitted, and put it back. Progress shows how many marked each class.
- **Done:** "Submitted." Once every form is submitted, a completion receipt the student can show, download as a PDF or print (DECISIONS 71). Nothing *has* to be printed.
- **Report a problem:** on every student page and the sign-in pages; a short note to the SAO with the page it came from, max 5 an hour. The SAO reads and marks them solved on Records > Problem reports.

### Records (SAO)

Teachers, subjects, classes and students can be added, edited or deleted by hand with the same checks as imports, and every change is logged. A teacher or subject can be deleted only when no class uses it; a student only if they never submitted a form. Student names, suffix and birthdate can be corrected; a student's sign-in can be reset.

## Mobile-first student side and PWA

Most students rate on phones, so the student side should be built phone-first and installable as a PWA. The SAO side stays a normal desktop web app, but works at any width: a collapsible sidebar on wide screens, a slide-in menu and stacked tables on phones and tablets (DECISIONS 76).

### Mobile layout (already proven in the reference)

- Design for a 360 px wide screen first; wide screens get their own layout (statement and 1-5 buttons on one row, like paper).
- Tap targets at least 48 px. Five rating buttons side by side, each about 54 px wide, so scale words stay at 9 characters or fewer ("Outstand.", "Very Sat.").
- One screen per part (I, II, III, Review). A first answer scrolls to the next unanswered item.
- Bottom bar on My forms: "3 of 5 forms done", minutes left, and a Continue button to the next unfinished form.
- Skeletons shaped like the content instead of spinners; no sideways scrolling; dark mode.
- Birthdate as month/day/year dropdowns, quicker on phones than a date picker. Password show/hide button.

### Installable PWA

- **Web app manifest** (in Next.js, `app/manifest.ts`): name, short name, icons (192 and 512 px, plus a maskable one), `display: standalone`, theme colour, and `start_url: /home` so it opens on My forms. (LEAF uses `/forms`.)
- **Service worker** that caches only the app shell (pages' JS, CSS, fonts, icons, the offline page). Never cache server responses that carry student data or the sign-in pages.
- **Install prompt:** on Android/Chrome, show an "Install app" button using the `beforeinstallprompt` event. On iPhone there is no such event, so show a one-time tip: Share, then Add to Home Screen.
- **Offline page:** "You're offline. Your answers are saved on this phone and will be sent when you're back online."

### Offline-safe answers

The reference already queues saves and retries on a dropped connection. A PWA can go one step further:

1. Every tap is saved first to the phone (IndexedDB), keyed by student, session and class.
2. A sync queue sends saved answers to the server when online, one request at a time, as the reference does.
3. The server stays the source of truth: rules still check the session is open and the student is enrolled. Answers saved after the session closes are rejected, and the student is told.
4. **Submit needs a connection.** The Submit button is disabled offline with a clear note.
5. When the student reopens a form, local answers not yet synced are merged with the server's copy.
6. **Clear local drafts on submit and on log out.** Some students use shared lab PCs or borrowed phones, so answers must not linger.
7. If the 2-hour session expires while offline, keep the drafts; after the student signs in again, the queue syncs.

### Optional later

- Push notifications ("SAST closes tomorrow, 2 forms left"). On iPhone these only work for an installed PWA (iOS 16.4+), so treat them as a bonus, not the main reminder. Class mayor section links remain the main nudge.
- Test on a low-end Android phone on slow mobile data, and with airplane mode mid-form.

## Questionnaire, scoring and report

The SAST form has 30 required items in three parts of 10, on a 1-5 scale, plus an optional comment. Max score is 150. Full wording is in `src/modules/sast/instrument.ts` (titled DRAFT until the SAO confirms it).

| Part | Report column | Items |
| --- | --- | --- |
| I | Management | 1-10 |
| II | Performance | 11-20 |
| III | Personality | 21-30 |

Scale: 5 Outstanding, 4 Very Satisfactory, 3 Satisfactory, 2 Fair, 1 Unsatisfactory. Phone buttons use short words of 9 characters or fewer ("Outstand.", "Very Sat.", "Satisf.", "Fair", "Unsatisf.").

### The 30 items

From the SAO's Google Form, as the reference stores them in `src/modules/sast/instrument.ts` (small grammar fixes, still marked DRAFT until the SAO confirms). Each statement completes "The Instructor / Professor...".

| No. | Part | Statement |
| --- | --- | --- |
| 1 | I Management | Comes to class on time. |
| 2 | I Management | Attends class regularly. |
| 3 | I Management | Orients about the University VMGO, the course and its objectives, requirements, grading system and classroom policies. |
| 4 | I Management | Asks questions, gives challenging examinations, and requires course outputs that develop analytical/critical thinking skills. |
| 5 | I Management | Gives and clarifies relevant assignments. |
| 6 | I Management | Maximizes class hour for learning. |
| 7 | I Management | Checks and returns test papers/course requirements promptly. |
| 8 | I Management | Gives time for consultation with students to assist their concerns. |
| 9 | I Management | Treats students fairly. |
| 10 | I Management | Exhibits ability to regulate acceptable behavior in the classroom. |
| 11 | II Performance | Comes to class prepared. |
| 12 | II Performance | Shows mastery of the lesson. |
| 13 | II Performance | Presents lesson clearly, systematically, and substantially. |
| 14 | II Performance | Creates more learning opportunities for students' active participation by providing interactive/collaborative activities. |
| 15 | II Performance | Facilitates learning with the application of appropriate technological tools to carry out the intended learning outcomes. |
| 16 | II Performance | Speaks the language of instruction (English or Filipino) clearly and fluently. |
| 17 | II Performance | Delivers thought-provoking questions. |
| 18 | II Performance | Knows when the students have difficulty understanding the lesson and finds ways to make it easy. |
| 19 | II Performance | Integrates values into the lesson. |
| 20 | II Performance | Inspires students' self-reliance in their quest for knowledge. |
| 21 | III Personality | Wears appropriate/smart-casual attire whether in face-to-face or online class arrangements. |
| 22 | III Personality | Exhibits pleasant disposition. |
| 23 | III Personality | Elicits positive reactions from students. |
| 24 | III Personality | Establishes harmonious relationship with students. |
| 25 | III Personality | Is professional in dealing with students. |
| 26 | III Personality | Uses appropriate language. |
| 27 | III Personality | Exhibits leniency in making decisions to accommodate students' issues and concerns. |
| 28 | III Personality | Shows the ability to facilitate students' academic needs and progress. |
| 29 | III Personality | Treats every student with equal respect. |
| 30 | III Personality | Entertains feedback and accepts constructive criticism from students. |

IV. Comments/Suggestions: optional free text, up to 2,000 characters.

### Scoring (per instructor, `src/modules/sast/scoring.ts`)

All counted SAST forms for the instructor that semester are pooled across their classes. Counted = submitted, not voided, in a closed SAST session.

```latex
\text{part mean} = \frac{\text{sum of that part's scores over all forms}}{\text{forms} \times 10}
```

- Part means are rounded half up to 2 decimals, using integer arithmetic (4.845 becomes 4.85).
- **Overall mean** = average of the three shown part means, rounded **up** to 2 decimals (4.7033 becomes 4.71). This copies the SAO's own Excel report; still to confirm with them.
- **VD** from the shown mean: 4.20-5.00 O, 3.40-4.19 VS, 2.60-3.39 S, 1.80-2.59 F, 1.00-1.79 U (F and U boundaries assumed).
- **Flag:** Overall VD of S, F or U is highlighted yellow.

| Mean (2 decimals) | Code | Verbal description |
| --- | --- | --- |
| 4.20 - 5.00 | O | Outstanding |
| 3.40 - 4.19 | VS | Very Satisfactory |
| 2.60 - 3.39 | S | Satisfactory (flagged) |
| 1.80 - 2.59 | F | Fair (flagged) |
| 1.00 - 1.79 | U | Unsatisfactory (flagged) |

**Worked example.** An instructor has 40 counted forms across their classes, so each part has 40 x 10 = 400 answers.

| Part | Sum of scores | Mean | VD |
| --- | --- | --- | --- |
| I Management | 1,936 | 1,936 / 400 = 4.84 | O |
| II Performance | 1,720 | 1,720 / 400 = 4.30 | O |
| III Personality | 1,330 | 1,330 / 400 = 3.325, half up 3.33 | S |
| Overall | | (4.84 + 4.30 + 3.33) / 3 = 4.1567, rounded up 4.16 | VS |

Overall is VS, so this instructor is not flagged, even though Personality is S.

### Consolidated report

- **Screen (Results, SAST):** one row per instructor, alphabetical: No., name (`LAST, FIRST M.`), Management, Performance, Personality, Overall (mean + VD each), and forms counted. Filters in the URL: department, show everyone or flagged only, order (name, overall high, overall low), name search. Rows fold into cards on phones.
- **Instructor page:** their row, then per class means, per item means (1-30), and comments without names in random order.
- **PDF per college:** laid out like the SAO's printed report (docs/templates/SAST-CONSOLIDATED-REPORT-TEMPLATE.md). Long bond (8.5 x 13 in); the CTU Danao letterhead on page 1 only (CTU seal left, Bagong Pilipinas right, address and SAO contacts, STUDENT AFFAIRS OFFICE); the rankings strip at the foot of every page; title block (college in large type, "STUDENTS' ASSESSMENT SURVEY FOR TEACHERS (SAST)", "CONSOLIDATED REPORT", "2025-2026 (2nd Semester)"); columns Ref. No., Names of Instructors, then Mean and VD per part and Overall; only the Overall VD cell highlighted yellow when S or lower; 56 rows on page 1, Courier numbers, signature block (Prepared by: SAST Focal Person; Checked and Verified: Dean, Student Affairs and Services; Certified Proper and In Order: Campus Director) kept with the last rows.
- **Who downloads:** only the SAO, final results only. This PDF is how deans and college offices receive their results. Instructors with no SAST forms are not listed.

## Data model

Everything hangs off a semester; the thing being rated is an **offering** (one instructor, one subject, one section). A SAST-only site can keep this shape and drop the QCE columns. Schema source: `supabase/migrations/0001_init.sql` plus later migrations.

| Table | Key columns | Purpose |
| --- | --- | --- |
| departments | code, name | COT, CME, COE, CEAS; groups instructors, sections and the per-college PDF |
| programs | code, department | BSIT, BIT-ELX |
| semesters | academic_year, term (1st/2nd/summer), is_current | One current semester at a time |
| instructors | department, last/first/middle, academic_rank | Rated records, no login |
| subjects | department, course_code, title, units | "PC 315 / PC 315L" = one class for now |
| sections | semester, department, program, year_level, block, shift, code | `code` generated, e.g. "BSIT 3A Day" |
| offerings | semester, instructor, subject, section | The class being rated |
| students | student_id (7 digits), names, department, birthdate_hash, password_hash, claimed_at, consent_at, session_version, failed_logins, locked_until | Student accounts |
| student_sections | student, section | Section membership |
| enrolments | student, offering, not_mine_at | Who rates which class |
| instruments | code, version, definition (jsonb), max_score | Versioned questionnaire, never edited once used |
| rating_sessions | semester, instrument, department_ids, opens_at, closes_at, status (draft/open/closed), opened_at, closed_at | One SAST round |
| session_offerings | session, offering, snapshot (jsonb) | Classes frozen at open; snapshot frozen at close |
| responses | session, enrolment, offering, status (in_progress/submitted), total_score, rating, comment, submitted_at, voided_at, voided_by, void_reason | One form |
| response_items | response, item_no, score 1-5 | One answer |
| admins | user_id (Supabase Auth), display_name | SAO accounts. No role, kind, program or department columns needed |
| app_settings | key, value | e.g. `first_sign_in` = birthdate or name |
| problem_reports | student, typed_student_id, page, message, ip_key, solved_at, solved_by | Report a problem inbox |
| login_throttle | key, failures, first_failed_at, locked_until | Lockouts |
| import_batches | semester, kind, file_name, status, report | Import review before publish |
| audit_log | actor, action, target, ip, at | Append-only log of every SAO write, including PDF downloads |

In the shared reference, `rating_sessions.module` is `'QCE'` or `'SAST'`. A SAST-only site can drop that column, or keep it if a second evaluation may come later. Dropped from the reference: `appointment_status`, `main_program`, `sef_ratings`, `released_at`/`released_by`, and the `admins` columns `role`, `kind`, `program`, `department_ids` and `instructor_id`.

## Rules worth copying

The reference puts every rule that must never be wrong in Postgres functions and triggers, not only in TypeScript:

- Only a student enrolled in a class that is in an open session can save an answer (`student_save_answer` checks both in one step).
- Submitting needs every item answered; the database computes the score.
- Submitted responses and their items can never be updated or deleted, except a logged SAO void.
- Opening a session freezes its classes; closing freezes a snapshot of each class.
- `audit_log` is append-only; responses and the log can't be truncated.
- Student IDs must be seven digits.
- Every function is revoked from public/anon and granted to the service role only.

## To confirm with the SAO

**Working baseline (decided 2026-12-05):** build with the 30 questions, the rounding (part means half up, overall rounded up) and the O/VS/S/F/U cut-offs exactly as written in this doc. None of the items below block the build; each is a small change if the SAO answers differently. Keep the scoring in one file so a change is one line.

- [ ] Overall mean: round up (as their Excel does) or round normally?
- [ ] Are the F (1.80-2.59) and U (below 1.80) boundaries right?
- [ ] One PDF for all colleges as well, or always one per college?
- [ ] Final questionnaire wording, so the DRAFT title can come off.
- [ ] Privacy statement says only the Guidance Counselor sees the data, but SAO admins see results. One must change.
- [ ] Lecture and lab (PC 315 / PC 315L): one form or two? The reference treats them as one class.
- [x] The SAO's own letterhead and footer for the PDF (docs/templates). Still to confirm: the SAO's mobile number on the contacts line, and the signatories' names.
- [ ] How should colleges receive their SAST report: printed by the SAO, or the PDF emailed?
