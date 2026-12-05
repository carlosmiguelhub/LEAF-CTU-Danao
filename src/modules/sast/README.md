# sast

The questionnaire and its maths. Pure TypeScript, no database, no React.

- `instrument.ts` — the 30 items, 3 parts, 5..1 scale with short phone labels. Must match the
  `questionnaire_items` rows in `supabase/migrations/` (checked by `instrument.test.ts`).
- `scoring.ts` — part means (half up), overall mean (rounded UP), O/VS/S/F/U, flagged, form validation.
  Means are integers in hundredths.
- `aggregate.ts` — per class, per instructor (forms pooled across classes), per item, per college report; and the
  same from database totals (`resultFromTotals`, `itemMeansFromTotals`), tested to equal the forms version.

Results pages and PDFs call these; components never compute a mean themselves.
