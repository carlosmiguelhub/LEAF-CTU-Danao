# Plan: Completion receipt (proof that a student finished)

Status: built 2026-12-06 (docs/DECISIONS.md 71-72; migration 13). Still to ask the SAO: the questions under
"Spec change" below. What was built differs from this plan in three small ways:
- The PDF is A5 (A6 was too small for a long class list).
- Its letterhead is text, like the reports, not the seal.
- SAO checks have no lockout (they need 2FA sign-in and the Student ID).

## The problem

A student who walks in to the SAO, for example for clearance, has no way to show they rated all their
instructors. The SAO can already check this by hand: Records > Students > the student's drawer lists
each form's status. But that needs a computer and a search.

## What the student gets

**The rule: there is a receipt only when every form is submitted.** Submitting one form, or four of five,
gives no receipt, no Print and no PDF. Forms the student marked "Not my class" don't count. Neither do
classes with no form in this period.

1. **A receipt screen** at `/receipt` (bottom nav stays: it opens from Profile, from My Forms once
   everything is done, and from the "All done" screen):
   - CTU seal and LEAF, "Evaluation complete";
   - name, Student ID, section, the period ("First Semester, SY 2026-2027");
   - one line per class: course code, instructor, "Submitted Dec 6, 2026, 2:14 PM" (Asia/Manila);
     classes marked "Not my class" are listed as "Removed: not my class";
   - "5 of 5 forms submitted";
   - a **receipt code** like `LEAF-7K3M-Q9TD` in large mono text;
   - "Issued Dec 6, 2026, 2:20 PM".

   It is sized to fit one phone screen, so a screenshot works as a copy.
2. **Save or print**, both shown only once every form is submitted:
   - **Download PDF**: the same receipt as a one-page PDF (A6, phone friendly), to keep in the phone's
     Downloads. Filename `LEAF-receipt-<StudentID>-<term>.pdf`.
   - **Print**: the browser's print dialog with a print stylesheet. It prints the receipt alone, without
     the bottom nav or buttons. On a phone the same dialog also offers "Save as PDF".
3. **Before every form is submitted**, the page is a checklist, not a receipt:
   - "3 of 5 forms submitted. Finish the rest to get your receipt.";
   - the classes still left, and a Continue button;
   - no code, no "Evaluation complete", no Download PDF and no Print, so it can't pass for proof.

   The PDF link also refuses on the server (it sends the student back to `/receipt`), so typing the
   address doesn't get around the rule. A test covers it.

What it never shows: scores, answers, the comment, or anything about other students. This keeps the
hard rule "Never show a student their score".

## How the SAO checks a receipt

A screenshot can be edited, so the code is what makes the receipt trustworthy.

- **Receipt code** = HMAC-SHA256 with a new secret `RECEIPT_SECRET` over
  `period id : student uuid : the sorted ids of the submitted responses`. It is cut to 40 bits and
  written in Crockford base32 (no 0/O or 1/I confusion) as `LEAF-XXXX-XXXX`. No database column is
  needed: the code is recomputed from the data each time.
- **Records > Students drawer** gets a "Completion" line: "All 5 forms submitted · code LEAF-7K3M-Q9TD",
  or "3 of 5 submitted".
- **A small "Check a receipt" page** (`/admin/receipts`, in the sidebar under Evaluation):
  1. The SAO types the Student ID from the student's school ID and the code from their phone.
  2. The page answers in one of three ways:
     - "Matches. Complete as of now.";
     - "Does not match.";
     - "This student is not complete now", for example when a form was voided after the receipt was
       issued: the code changes, so an old screenshot stops matching.
  3. Each check is written to the audit log (`receipt.check`). The check is rate-limited like the
     other SAO actions.
- Because the code covers the submitted responses, a voided form invalidates the old receipt.

## Steps

1. **Logic** in `src/modules/receipts/`, pure where possible, with tests:
   - `receiptCode(secret, periodId, studentId, responseIds)` plus format and parse; tests cover a
     stable output, order independence and Crockford characters only;
   - `receiptView(rows)`: complete or not, counts, lines, using the same "done" rule as
     `forms/summary.ts` `progress()`.
2. **Read** (server, service role): the student's latest period that is open or closed (not cancelled),
   with each class's status and `submitted_at`.
   - Today `myForms()` reads only the open period. The receipt must still work after the SAO closes the
     period, and that is when students most need it, at clearance time.
   - Possibly one SQL function `student_receipt(student uuid)` in a new migration. It returns no score
     column.
3. **Student page** `src/app/(student)/receipt/page.tsx`, behind `requireStudent()`. Add links:
   - from the Done page: "View my receipt" when all forms are done;
   - from My Forms: a "Get your receipt" card when all forms are done;
   - from Profile: a "Completion receipt" row.
   - The page shows "Download PDF" and "Print" only when `receiptView` says complete. Print calls
     `window.print()`; a `print:` stylesheet hides the nav and the buttons.
4. **PDF** route `src/app/(student)/receipt/pdf/route.ts`, built like the reports:
   - it calls `requireStudent()`, then refuses (redirects to `/receipt`) unless every form is submitted;
   - `@react-pdf/renderer`, built-in fonts, `pdfText()`, `Cache-Control: no-store`;
   - it uses the CTU seal as a PNG, since react-pdf can't read webp: add `src/assets/ctu-seal.png`;
   - make sure the service worker never caches `/receipt` (it caches the app shell only; add a test or a
     check in `sw.ts`).
5. **SAO side**:
   - the Completion line in the Records drawer;
   - the `/admin/receipts` page with `requireAdmin()`, a Zod schema for Student ID and code, and
     `ActionForm`;
   - the audit line;
   - the sidebar entry: add `verified` to `ICON_NAMES`.
6. **Env**:
   - add `RECEIPT_SECRET` to `.env.example`, `.env.local`, the CI workflow and later Vercel;
   - if it is missing, fail with a clear "not configured" error, as the other secrets do.
7. **Tests**:
   - unit tests (code, view, Zod); `receiptView` cases:
     - 0 of 5, 1 of 5 and 4 of 5: not complete, no code;
     - 5 of 5: complete;
     - 4 submitted plus 1 "Not my class": complete;
     - a voided form: not complete;
   - e2e: with 1 of 2 forms submitted, `/receipt` shows no Print or Download and `/receipt/pdf`
     redirects back;
   - a PGlite test that the receipt read never returns a score;
   - e2e: finish all forms, open `/receipt`, read the code, sign in as the SAO, check it and get
     "Matches".
8. **Docs**:
   - docs/SPEC.md "Done" line;
   - docs/DECISIONS.md: the receipt, the code and why it is recomputed rather than stored;
   - CLAUDE.md layout notes;
   - docs/PROGRESS.md.

## Spec change to confirm with the SAO

docs/SPEC.md: "Done: 'Submitted. Nothing to print.'" That line was meant to stop students printing
anything. The receipt keeps that idea: nothing has to be printed, and the phone screen or the PDF is
enough. The Done screen would read "Submitted. Your receipt is on your phone." Ask the SAO:

- What will they use it for (clearance, a requirement for exams, just reassurance)? If it is clearance,
  would a per-section list of finished students suit them better? The Progress roster already has it,
  and a CSV export of it would be a smaller feature.
- Should the receipt list instructor names, or only course codes? Listing them helps the SAO compare,
  but anyone looking at the phone sees whom the student rated (not how).

## Size and risk

About one session, plus the SAO's answer.
- **Risk:** low.
  - Read-only for students; no change to how forms are submitted.
  - One new secret; possibly one new read-only SQL function.
- **Left out on purpose:**
  - a QR code: the SAO works at a desktop, and typing 8 characters is quicker than finding a scanner;
  - Google/Apple Wallet passes: they need paid developer accounts and give little over a PDF.
