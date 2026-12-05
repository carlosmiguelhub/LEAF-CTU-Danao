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
