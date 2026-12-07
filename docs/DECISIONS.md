# Decisions

Choices that refine docs/SPEC.md. Newest last. Each one is small to reverse.

1. **Naming.** The spec (copied from SURI) says departments / offerings / rating sessions. LEAF uses the build
   guide's names: **colleges**, **classes**, **evaluation periods**. Same meaning.
2. **One evaluation period per semester**, with the colleges chosen on the period (build guide, "Fixes to the
   existing designs"). A class belongs to at most one period per semester.
3. **Rating form variant:** `rating_form_part_i` (5-4-3-2-1 buttons, "x of 10 rated", part tabs).
4. **Part names and item count:** Management / Performance / Personality, 30 items. The Stitch
   `instructor_detail` labels and its 24 items are ignored.
5. **Settings roles** (Lead Admin, Data Staff, ...) are display labels only. Every SAO has the same rights.
6. **Student forgot password** uses Student ID + birthdate, not email.
7. **PWA start_url** is `/forms` (the spec's reference used `/home`).
8. **Repo location** is this folder (`C:\Users\Carlos\CTU-DANAO\LEAF`); the Stitch exports stay where they
   were uploaded, under `Design/`, instead of being copied to `design/stitch/`.
9. **Supabase is a placeholder** until the build is finished. Migrations are written and kept valid, but nothing
   runs against a database yet.
10. **Theming.** Both sides share token names with different values, so tokens are CSS variables scoped by
    `.theme-student` / `.theme-sao` rather than two global `@theme` blocks.
11. **SAO sign-in is four separate pages:** `/admin/login`, `/admin/setup-2fa`, `/admin/verify` and
    `/admin/new-password`. The 2FA block on `admin_login` becomes the verify step. The password field on
    `setup_2fa` moves to its own step 3 of 3, after the authenticator, so a password only ever changes at aal2.
    The design's six code boxes are one field, so paste and one-time-code autofill work.
12. **Every Supabase Auth call happens on the server**, in server actions using the anon key and the admin's own
    session. The browser never loads supabase-js. The auth cookies are httpOnly, limited to `/admin`, and last
    12 hours at most.
13. **Idle timeout** uses a separate signed cookie (`leaf-admin-seen`, an HMAC with `ADMIN_SESSION_SECRET`)
    tied to the Supabase `session_id`. The proxy renews it on each `/admin` request and signs a stale session out.
14. **SAO "Forgot password?"** tells the admin to ask another SAO to reset it from Settings. There is no email
    reset link, as in the spec. `scripts/reset-admin.mjs` is the emergency path when no SAO can sign in.
15. **A Supabase user who isn't in `admins`** is signed straight back out and told the account can't use the
    SAO site. The attempt counts towards the lockout like a wrong password.
16. **Icons use their own class**, `leaf-icon`, instead of `.material-symbols-outlined`. Google's stylesheet
    sets `font-size: 24px` on that class outside any CSS layer, which silently overrode every icon size utility.
17. **Import templates are CSV with plain-language headers** ("Last name", "Course code"). Headers match
    case- and space-insensitively, with a few aliases ("Class section"). XLSX is read too; date cells become ISO
    dates. Text dates must be `YYYY-MM-DD`, `MM/DD/YYYY` or "March 14, 2005": day-first is never guessed.
18. **Import in dependency order:** instructors and subjects, then classes, then students, then irregular
    enrolments. Each kind refers to the earlier ones by name or code, and a row that points at nothing is an error
    on that row, not a silent skip.
19. **Section syntax** is `PROGRAM YEARBLOCK [Day|Night]` ("BSIT 3A", "BIT-ELX 2B Night"); Day when no shift
    is given. Classes and students create the section if it doesn't exist yet.
20. **Enrolments know where they came from** (`enrolments.source`: `section` or `list`). Block-section students
    get every class of their section through triggers, and lose them when they leave the section, unless a form
    was already started. Irregular students come from the enrolments import ("list"), which the triggers never
    touch.
21. **Birthdates are hashed on the server** (HMAC-SHA256 with `BIRTHDATE_PEPPER`) before they reach the
    database. While the pepper is a placeholder, imports and Records refuse rows with a birthdate instead of
    storing an unusable hash. A student import without a birthdate keeps the one on file.
22. **"Same one?"** asks only when an incoming instructor or subject is close to an existing one but not exact
    (Jaro-Winkler ≥ 0.92 on names; the same title under a different course code). The SAO's answer is per row.
23. **Records keeps its state in the URL** (tab, search, filters, page, open drawer), so a reload, the back button
    or a shared link shows the same view. Classes can be added or deleted by hand but not edited: a wrong class is
    deleted (only before it is rated) and added again.
24. **Hand edits can't remove what results need.** The delete buttons are off, with the reason, when the
    database would refuse anyway (a teacher or subject with classes, a student who submitted, a class in a
    period). Voiding a form needs a reason and frees the place so the student can rate that class again.
25. **Creating a period creates its semester** (school year + term) if it doesn't exist yet. The current
    semester is chosen on the Evaluation Periods page; Records and imports start on it.
26. **Period dates are Manila calendar days.** A period runs from 00:00 of its start day to 23:59:59 of its end
    day. Both are optional: no start means "from when it is opened", no end means "until closed by hand". An open
    period can still move its end date, but not its colleges or start.
27. **Closing at the end date:** students can't save after `closes_at` (enforced in SQL). A Vercel Cron job calls
    `/api/cron/close-periods` daily at 00:05 Manila with `CRON_SECRET`, and the Evaluation Periods page runs the
    same `close_due_periods()` when it loads, so a due period is never shown as open.
28. **A closed period stays closed.** The design's "Open Period" button on closed rows is dropped: reopening would
    change final results. Cancel works on a draft or a mistaken open period while no form has been submitted.
29. **Period controls live in a drawer** (`?edit=<id>`) rather than as one-click buttons in the table, so opening
    shows how many classes freeze and closing shows how many students still have forms left before confirming.
30. **Student passwords use scrypt** (Node's built-in, N = 2^15, r = 8), stored as `scrypt$N$r$p$salt$hash` so the
    cost can rise later. No extra dependency. A missing account still spends a full check, so timing doesn't
    reveal which Student IDs exist.
31. **Step 1 → step 2 of activation and forgot password** is carried by a 10-minute signed cookie
    (`leaf-student-ticket`), one purpose each. Step 2 re-reads the student, so a ticket can't claim an account
    that was claimed meanwhile.
32. **"Device" for lockouts is the IP address.** The keys are `student:<Student ID>:<IP>` (5 tries) and
    `student-ip:<IP>` (300, or 100 while Turnstile is off). Turnstile appears after 3 wrong tries on a key or 20
    from one IP, and only once its keys are set; until then nothing asks for it.
33. **The privacy notice was rewritten** to say what LEAF does: the SAO sees who finished, not who answered what;
    instructors and deans get unnamed averages and comments; answers are stored linked to the account (so a class
    can't be rated twice) but never shown that way. The Stitch text promised anonymisation before storage and
    named one section and term. This settles the SPEC open question about the Guidance Counselor. **The SAO and
    the campus Data Protection Officer should review the wording before launch.**
34. **The class mayor's link** (`/login?s=BSIT 3A Day`) only shows the section on the sign-in page and carries it
    to activation, where a mismatch with the student's real section shows a note. It never changes any data.
35. **Change password** asks for the current one (counted towards the lockouts), ends every other session and
    keeps the current one. Log out ends every session, as the spec says.
36. **"Minutes left" on My forms** is an estimate: 3 minutes per unfinished form (30 taps and a quick review).
37. **The rating form is a task screen**: back arrow, no bottom bar, and on tablets and laptops the frame widens
    to 880 px so each statement and its five buttons share one row, like paper. The design's "Save Draft" button
    is dropped: every tap saves itself, and "Save and exit" just goes back to My forms.
38. **Rating saves never redirect.** If the session has ended, the save returns "signed out" and the form stops
    and says so, instead of jumping to the sign-in page mid-rating. Every answer already saved is kept.
39. **The student sees their own draft answers and comment** (to finish later), but nothing after submitting:
    a submitted form shows only "Submitted". No score or mean is ever sent to the student side.
40. **"Not my class"** is on each My forms card and at the bottom of the rating form; removed classes are listed
    under "Removed as not my class" with Put back. They don't count in "N of M forms done".
41. **Precache only the shell's CSS, the icons and /offline.** JS chunks are cached as pages load them
    (CacheFirst, hashed names), so a phone never downloads the SAO side's spreadsheet and PDF code. Pages are
    network-only and never stored; page-data (RSC) requests and server actions bypass the worker entirely.
42. **The service worker is registered only by the student layout, in production** (`pnpm dev` has none). It
    still controls /admin (scope is the whole site), but there it only serves hashed static files; offline,
    the SAO sees the browser's own error, not the student offline page.
43. **A draft holds only what the server hasn't confirmed.** Each tap goes to IndexedDB, then to the queue; a
    successful save removes it (unless a newer value is waiting). So "merge on reopen" is simply the server's
    copy with this phone's unsent changes on top.
44. **Drafts are dropped** on submit, on log out (every draft on the phone), when the server refuses for good
    (form closed or already sent), and when they belong to a period that is no longer open. A "signed out"
    refusal keeps them: My forms sends them after the next sign-in.
45. **"On this phone"** replaces "Not saved yet" in the save status while offline, when IndexedDB works. If it
    doesn't (private mode, storage full), the form still saves straight to the server and warns before leaving.
46. **Install help:** Android gets an "Install app" button (Profile) and the chip under the sign-in form, from
    `beforeinstallprompt`; iPhone gets a dismissible "Share, then Add to Home Screen" tip in the same places,
    remembered in localStorage. Nothing shows once LEAF runs installed.
47. **Icons** are drawn from the LEAF mark (white leaf on #6750A4): 192, 512, maskable 512 (glyph inside the safe
    zone) and a 180 px Apple touch icon, in `public/icons/`.
48. **Completion rate counts students**, not forms: a student is done when every form still due is submitted
    (classes marked "not my class" don't count; marking them all counts as done). Forms submitted ÷ due is shown
    beside it. Both come from `period_progress_rows` and `src/modules/progress/summary.ts`.
49. **A section's roster counts the classes of that section.** An irregular student with classes in two sections
    appears in both rosters with that section's forms; overall totals count each student once.
50. **Roster statuses:** Not signed in (account never activated), Not started (activated, no form touched),
    In progress, Done. Names and statuses only; the roster never shows a score or an answer.
51. **Progress and the dashboard show the open period, else the latest closed one.** Progress can switch to any
    counted period. It re-reads every minute only while the period is open.
52. **Flagged instructors on the dashboard** show while the period is open, marked Provisional, and as final once
    it closes. Means come from part totals summed in Postgres (`period_instructor_sums`) through
    `resultFromTotals` in src/modules/sast, which is tested to equal scoring from the forms themselves.
53. **The dashboard's next step** follows the current semester: Import (no classes yet), Create the period, Open
    the draft, or See results (closed). Nothing while a period is open: the dashboard is for monitoring then.
54. **Problem reports have a category** (new nullable column; the six from the design, plus "Can't sign in").
    Reports work signed out, from every sign-in page ("Trouble signing in?"), since that is the commonest
    problem; a typed Student ID is kept as text only and never linked. The page sent from is a LEAF path only.
55. **5 reports an hour** per device (HMAC of the IP with STUDENT_SESSION_SECRET, never the address) and per
    signed-in student, counted in `submit_problem_report` under an advisory lock. The student isn't notified
    when a report is solved; the SAO fixes the record and marks it solved (or opens it again).
56. **Problem Reports has its own sidebar page** (`/admin/problem-reports`) rather than a Records tab, as in the
    SAO design; SPEC.md's "Records > Problem reports" is read as this page.
57. **SAO accounts live on Settings** (the design), not Records. Add gives a temporary password shown once on
    screen; Reset gives a new one and removes every authenticator; Remove is refused for yourself and whenever
    it would leave fewer than 2 accounts (checked in `remove_admin` under a table lock), then deletes the
    Supabase sign-in. Titles are labels with no permissions.
58. **Changing your own SAO password** checks the current one on a throwaway Supabase client (counted towards
    the sign-in lockout) and then sets the new one with the service role. Email changes aren't offered: add a new
    account instead.
59. **The audit log viewer** shows every line, newest first, filterable by area, in words with the raw action
    name under it. Student actors show as "A student" and student targets are hidden. The dashboard's recent
    activity leaves out sign-ins and student account events.
60. **CSV exports** (the reminder list) start with a BOM, use CRLF, and prefix cells starting with = + - @ with an
    apostrophe so a crafted name can't run as a spreadsheet formula (`src/lib/csv.ts`). Each export is logged.
61. **Results and reports read the snapshot taken at close** (else the record as it is now, while open): name,
    rank and the instructor's own college. A later edit to an instructor never changes a closed period's report.
    The per-college PDF lists an instructor under their own college, whichever college's sections they taught.
62. **The Results program filter** lists instructors who taught at least one section of that program. Their means
    stay pooled over all their classes (docs/SPEC.md); the page says so when the filter is on.
63. **Instructors with classes but no counted forms** are left off Results and the PDFs (there is nothing to
    report). Their instructor page still opens and shows their classes with 0 forms.
64. **Response rate** = forms submitted ÷ students due over the instructor's classes ("not my class" left out),
    shown with both counts. Respondents = counted forms (submitted, not voided).
65. **Comments are shown as text only, in a fresh random order each time**, with no class or section beside
    them (the design shows a section label; in a small class that could point to the writer). See 70 for the
    minimum number of forms.
66. **Provisional view:** while a period is open, Results and instructor pages carry a "Provisional" notice and
    no PDF button; the PDF routes refuse (409). The CSV export still works, with "Provisional" on every row and
    in the file name. Reports lists closed periods only.
67. **PDF layout:** long bond, built-in PDF fonts (Helvetica, Courier: nothing to download or ship). The college
    report has fixed row heights so its pages are planned exactly (`paginateReport`): 56 rows on page 1, 66 on
    later pages, and the signature block never alone (the last 3 rows go over with it). Long names shrink to
    6 pt, then end in "…". Flagged rows are yellow. Characters the PDF fonts can't print: emoji are dropped,
    others show as "?"; the web page shows the full text. Signature names are left blank to be written by hand
    (the SAO hasn't given them); the letterhead is plain text in `src/modules/reports/pdf-common.tsx` until the
    SAO sends theirs (SPEC.md open question).
68. **Each PDF download is logged** (`report.download`, with the college or instructor and the period), and so is
    the Results CSV (`results.export`). Reports shows each college's last download and the download history,
    so the SAO can see which colleges were sent theirs.
69. **No college mean.** The Reports design shows a "College Mean"; the spec defines no such figure, so Reports
    shows instructors listed, forms counted and flagged instead. "vs previous semester" changes in the instructor
    design are left out too, until there is a previous period to compare with.
70. **At least 3 counted forms before details show** (`MIN_FORMS_FOR_DETAIL`, found in the pre-pilot audit).
    With one form, an instructor's item means are that student's answers and the comment is theirs, and
    Records shows who submitted the class: the SAO could see which student gave which answer (CLAUDE.md hard
    rule). So with 1 or 2 forms the instructor page and PDF hold back item means and comments, and a class
    with 1 or 2 forms shows no means in the per-class table (its forms still count in the instructor's result).
    The consolidated report still lists every instructor with forms, as the spec requires: with 1 or 2 forms
    those part means are close to one student's ratings, but per part, not per answer. The SAO may raise the 3.
71. **Completion receipt** (docs/plans/completion-receipt.md; refines SPEC "Done: Nothing to print"). A student
    who has submitted every form that counts ("not my class" doesn't) gets `/receipt`: name, Student ID,
    section, the period, each class with its submission time, and a code `LEAF-XXXX-XXXX`. Only then can they
    print it or download it as a PDF (`/receipt/pdf` sends anyone else back to `/receipt`). Before that, the page
    is a checklist with no code. The receipt covers the student's latest period that has started (open or closed),
    so it still works at clearance time after the period closes. Never a score or an answer.
72. **The receipt code is recomputed, not stored**: the first 40 bits of HMAC-SHA256(`RECEIPT_SECRET`,
    period:student:sorted submitted response ids), Crockford base32. The SAO checks it at `/admin/receipts`
    (Student ID + code: matches / does not match / not complete now) or reads it in the Records student drawer.
    A form voided after the receipt changes the code, so the old screenshot stops matching. Each check is
    audit-logged (`receipt.check`). No lockout on checks: only signed-in SAO (with 2FA) can make them, and each
    needs the Student ID too. The PDF letterhead is text, like the reports (react-pdf can't read the webp seal).
73. **Light and dark mode** (docs/plans/light-dark-mode.md). Both sides, three choices: System (the default),
    Light, Dark. The choice is a plain cookie `leaf-theme` (light/dark; no cookie = System), not httpOnly and
    holding no student data, so a tiny inline script in <head> can apply it before the first paint (no white
    flash) without making every page dynamic. Dark colours apply on screens only, so a printed receipt stays
    dark-on-white. PDFs and CSVs are unaffected. Student dark = the Material 3 baseline dark scheme; SAO dark =
    a dark Slate with a lighter primary (#A68AF2) so buttons and links keep 4.5:1. The phone status bar follows
    the system setting only (the manifest can't read the cookie).
74. **Notifications: a bell for everyone, phone pushes for those who allow them** (docs/plans/notifications.md).
    No SMS. Web push (VAPID, `web-push`) is free, works on Android in the browser, and on iPhone once LEAF is on
    the Home Screen (iOS 16.4+). Messages:
    - "open": when a period starts;
    - "2 days left": two Manila days before the closing day;
    - "last day": on the closing day;
    - "receipt ready": bell only;
    - the SAO's manual reminder from Progress: at most every 6 hours, audit-logged `notify.remind`.

    All go only to students with forms left. Scheduled ones are written and pushed by the 08:00 Manila cron.
    Opening a period writes "open" at once and pushes it if it is daytime (08:00-20:00), else at 08:00. The text
    carries counts and dates only (lock screens are public). Logging out ends the session everywhere, so it
    deletes all the student's push subscriptions. A sign-in reset does too (trigger). A shared phone's
    endpoint moves to whoever turned reminders on last, or opens My Forms with them on.

75. **The college PDF follows the SAO's printed Consolidated Report** (docs/templates). Letterhead with the CTU
    seal and Bagong Pilipinas logo, the SAO's contacts (saodanao@ctu.edu.ph, local 109) and STUDENT AFFAIRS
    OFFICE; the rankings strip on every page with LEAF's small "generated ... · Page n of m" line under it (kept
    so printed copies can be told apart); "Ref. No." / "Names of Instructors" headings in Courier; semester as
    "2025-2026 (2nd Semester)"; only the Overall VD cell is yellow for S or lower (was the whole row). The
    signature block and VD legend stay after the last row (not on the SAO's page 1). The instructor PDF shares
    the letterhead and footer. The pictures are PNG data URIs in src/modules/reports/report-images.ts, made by
    scripts/gen-report-images.py, so the route handlers read no files at run time.

76. **The SAO side works at any width, and its sidebar collapses** (refines SPEC "SAO side stays desktop").
    - From 1024px: the sidebar sits beside the page and collapses to a 72px icon rail, with the labels kept
      for screen readers and shown as tooltips. The choice is the plain cookie `leaf-sao-nav`, read by the
      layout so the first paint has the right width.
    - Below 1024px: the sidebar is a slide-in menu behind ☰ in the top bar. It closes on ×, the backdrop,
      Escape or a link, and it can't be reached by keyboard or screen reader while closed.
    - The top bar wraps; page padding shrinks; filter fields and two-column grids stack on phones; tab bars
      scroll sideways.
    - DataTable rows become "header: value" cards below 768px (CSS only, one DOM), so no page scrolls sideways
      at 390px.

77. **LEAF draws the authenticator QR itself** (`src/lib/auth/qr.ts`, from Supabase's `totp.uri`). Supabase's own QR
    is error-correction level H with no white border, shown at 160px: about 2.5 px a square, and on a dark page
    no quiet zone. Microsoft Authenticator on Android couldn't read it. Ours is level M, black on white whatever
    the theme, a 4-square white border, 240px: about 4 px a square. The typed setup key stays as the fallback.
    The sign-in e2e decodes the QR as shown and checks it carries the typed key.
