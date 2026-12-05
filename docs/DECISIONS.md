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
