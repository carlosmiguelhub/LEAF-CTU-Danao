# Data model

Source of truth: `supabase/migrations/`. Checked on every `pnpm test` by `tests/db/schema.test.ts`, which applies
all migrations and the seed to an in-memory Postgres (PGlite), because Supabase is still a placeholder.

Every table has RLS on with **no policies**, and `anon` / `authenticated` hold no table or function privileges.
Only the service role (server code) reads or writes.

## Tables

| Table | Key columns | Purpose |
| --- | --- | --- |
| colleges | code, name | COT, CME, COE, CEAS. Groups sections and the per-college PDF |
| programs | college_id, code | BSIT, BIT-ELX |
| semesters | academic_year, term, is_current | One current semester at a time |
| instructors | college_id, last/first/middle_initial, academic_rank | Rated records, no login |
| subjects | college_id, course_code, title, units | "IT 314" (lecture + lab = one class for now) |
| sections | semester_id, program_id, year_level, block, shift, code | `code` ("BSIT 3A Day") and `college_id` filled from the program |
| classes | semester_id, instructor_id, subject_id, section_id | The thing being rated |
| students | student_id (7 digits), names, suffix, college_id, birthdate_hash, password_hash, claimed_at, consent_at, session_version | Student accounts (custom sign-in) |
| student_sections | student_id, section_id | Section membership |
| enrolments | student_id, class_id, source (section/list) | Who rates which class. `section`: kept in step with the student's block section by triggers; `list`: from the irregular enrolments import |
| admins | user_id (auth.users), display_name, email, title, must_choose_password | SAO accounts. `title` is a label only |
| settings | key, value (jsonb) | `student_sign_in_method` = "birthdate" or "last_name" |
| audit_log | actor, action, target, detail, ip, at | Append-only log of every SAO write |
| login_attempts | key, failures, first_failed_at, locked_until | Lockouts. SAO keys: `admin:<email>:<ip>` (5), `admin-ip:<ip>` (20), `totp:<user>` (5). Student keys: `student:<Student ID>:<ip>` (5), `student-ip:<ip>` (300, or 100 without Turnstile) |
| push_subscriptions | student_id, endpoint (unique), p256dh, auth, last_used_at | One per phone/browser with reminders on. Deleted on logout, on a sign-in reset (trigger) and when the push service says it is gone |
| student_notifications | student_id, period_id, key, kind, title, body, link, read_at, pushed_at | The bell list and the record of pushes. Unique (student, period, key): each notice once |
| problem_reports | student_id, typed_student_id, page, message, category, ip_key (HMAC of the IP), solved_at, solved_by | Report a problem inbox |
| import_batches | semester_id, kind, file_name, uploaded_by, status, report, published_at | Import history; `report` holds the created/updated/skipped counts |
| questionnaire_items | item_no (1-30), part (1-3), part_title, text | The 30 SAST statements |
| evaluation_periods | semester_id, status (draft/open/closed/cancelled), opens_at, closes_at, opened_at, closed_at | One per semester |
| period_colleges | period_id, college_id | Colleges the period covers (editable only in draft) |
| period_classes | period_id, class_id, snapshot | Classes frozen at open; report details frozen at close |
| responses | period_id, class_id, enrolment_id, status, total_score, submitted_at, voided_* | One form |
| answers | response_id, item_no, score 1-5 | One answer |
| comments | response_id, body (≤ 2,000) | Optional comment, shown unnamed |
| not_my_class | enrolment_id, period_id | Student hid a wrongly loaded class |

## Constraints that carry the spec

- **One response per student per class per period:** unique `(period_id, enrolment_id)` where not voided.
- **One period per class per semester:** `period_classes.class_id` is unique, and one non-cancelled period per semester.
- **One open period at a time:** partial unique index on `status = 'open'`.
- Student IDs are seven digits. Scores 1-5. Items 1-30. Comments ≤ 2,000 characters.

## Functions (service role only)

| Function | Does |
| --- | --- |
| `open_period(period, actor)` | Draft → open; freezes classes of the chosen colleges; refuses if none; audits |
| `close_period(period, actor)` | Open → closed; snapshot trigger freezes report details; audits students left |
| `close_due_periods()` | For the scheduled job: closes every open period past `closes_at` |
| `cancel_period(period, actor)` | Draft/open → cancelled while nothing is submitted; frees the classes |
| `period_candidate_classes(period)` | Classes a draft would rate ("N classes would be rated") |
| `period_students_left(period)` | Students with forms left (close warning) |
| `class_snapshot(class)` | Instructor, rank, college, course code, section as a report prints them |
| `student_open_form(student, class)` | The student's enrolment + open period for a class, or nothing |
| `student_save_answer(student, class, item, score)` | Autosave one tap |
| `student_save_comment(student, class, text)` | Save or clear the comment |
| `student_submit(student, class)` | Submit; the DB checks 30 answers and computes the score. Returns nothing |
| `student_set_not_mine(student, class, bool)` | Mark / restore "not my class" |
| `student_my_forms(student)` | My forms: the open period's classes with status and answered count. No scores |
| `student_form_state(student, class)` | One open form: status, own draft answers and comment (none once submitted), class details |
| `student_receipt(student)` | The completion receipt: the student's latest started period, each class's status, submitted response id and time. No scores |
| `submit_problem_report(student, typed, page, message, category, ip_key)` | Report a problem; refuses a 6th in an hour per device or student |
| `set_problem_report_solved(report, solved, actor)` | Mark solved / open again (logged) |
| `period_progress_rows(period)` | Per student per section: forms due, submitted, started, not mine, activated. No scores |
| `period_instructor_progress(period)` | Per instructor: classes, forms due, submitted, not mine |
| `period_instructor_sums(period)` | Per instructor per part: counted forms, score sum, answers (means are computed in src/modules/sast) |
| `period_result_instructors(period)` | Every instructor with a class in the period: name and rank as frozen at close, own college, programs taught |
| `period_instructor_classes(period, instructor)` | Their classes: course code, title, section, students due, forms submitted |
| `period_instructor_forms(period, instructor)` | Their counted forms (ids only; used by the three below) |
| `period_class_sums(period, instructor)` | Per class per part: counted forms, score sum, answers |
| `period_item_sums(period, instructor)` | Per item: counted forms, score sum |
| `period_instructor_comments(period, instructor)` | Comment text only, random order |
| `set_setting(key, value, actor)` | Change a setting (logged); checks the sign-in method value |
| `remove_admin(target, actor)` | Remove another SAO; refused for yourself or below 2 accounts (logged) |
| `claim_student`, `reset_student_password`, `bump_student_session`, `unclaim_student` | Student account lifecycle |
| `ensure_section(semester, program, year, block, shift)` | The section's id, created if missing |
| `import_instructors`, `import_subjects` (semester, file, actor, rows, skipped) | Upsert by id or natural key; returns created/updated/skipped |
| `import_classes(...)` | Creates classes and any new sections; returns created/existing/new_sections |
| `import_students(...)` | Upsert by Student ID; keeps a stored birthdate hash when none is given; moves students between sections |
| `import_enrolments(..., commit)` | Irregular class lists; resolves in SQL and returns row errors; `commit = false` is a dry run |
| `create_period(year, term, colleges, opens, closes, actor)` | Draft period for a semester (created if new) with its colleges; audits |
| `update_period(period, colleges, opens, closes, actor)` | Draft: colleges and dates. Open: the end date only |
| `ensure_semester(year, term)` | The semester's id, created if missing (school year must be two years in a row) |
| `set_current_semester(semester, actor)` | Makes it the one current semester; audits |
| `period_class_count(period)` | Draft: classes opening would freeze now. Otherwise: frozen classes |
| `audit(actor, action, target, detail)` | Append to the audit log |
| `throttle_locked(keys)` | The running lock among these `login_attempts` keys, or null |
| `throttle_fail(key, max, window, lock)` | Count a failure; locks the key on the `max`th within the window (15 / 15 min) |
| `throttle_clear(key)` | Forget a key after a right answer (per-IP keys only expire) |
| `throttle_failures(key, window)` | Failures still counting on a key (Turnstile threshold) |
| `throttle_prune()` | Delete rows with nothing left to remember |

## Triggers

- Responses start `in_progress`; become `submitted` only through `check_submission` (open period, 30 answers, score computed).
- Submitted responses, their answers and comment can't change or be deleted; the only change is a one-time SAO void
  (admin + reason, audited), or the student link going null if the student is deleted.
- A student who submitted a form can't be deleted.
- Joining a section enrols the student in all its classes; a new class enrols its section's students; leaving a
  section removes those enrolments unless a form was started (`source = 'section'` only).
- `audit_log` is append-only; `audit_log`, `responses`, `answers`, `comments` can't be truncated.
- Period status only moves draft → open → closed, or draft/open → cancelled. Colleges change only in draft.
- Closing snapshots every class; a snapshot can't be changed afterwards.

## Types

`pnpm db:types` writes `src/lib/db/database.types.ts` from a running local Supabase. Not generated yet (placeholder
phase); the client in `src/lib/db/server.ts` is untyped until then.
