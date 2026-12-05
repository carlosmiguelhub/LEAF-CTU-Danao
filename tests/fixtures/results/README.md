# Results fixture (Phase 10)

A hand-checked SAST report. `tests/db/results.test.ts` seeds these forms into a fresh database, closes the
period, builds the College of Technology consolidated report and BAUTISTA's instructor report as PDFs, reads the
text back out of the PDFs and compares every number with the sheets below. The expected numbers were worked out
by hand, not by LEAF.

## Who teaches what

Two COT sections, BSIT 3A Day (students s1-s4) and BSIT 3B Day (s5-s8). Every student of a section is due to rate
every class of that section.

| Class       | Instructor       | College | Section |
| ----------- | ---------------- | ------- | ------- |
| bautista-3A | BAUTISTA, Ana L. | COT     | 3A      |
| bautista-3B | BAUTISTA, Ana L. | COT     | 3B      |
| abad-3A     | ABAD, Ben        | COT     | 3A      |
| cruz-3B     | CRUZ, Carla M.   | COT     | 3B      |
| delacruz-3B | DELA CRUZ, Dante | COT     | 3B      |
| egoy-3A     | EGOY, Eva        | CME     | 3A      |
| flores-3B   | FLORES, Fe       | COT     | 3B      |

## `forms.csv`

One line per form: the 10 scores of each part, in item order. `voided` forms are submitted then voided by the
SAO, `in_progress` ones are never submitted: neither counts. EGOY is in CME, so not on the COT report; FLORES has
no forms, so is not listed (docs/SPEC.md > Consolidated report).

## `sast-cot-expected.csv`, by hand

Part mean = part sum / (forms x 10), half up. Overall = average of the three shown part means, rounded up.

- ABAD: 100/30 = 3.333 -> 3.33; 101/30 = 3.367 -> 3.37; 102/30 = 3.40. (3.33 + 3.37 + 3.40)/3 = 3.3667 -> 3.37 S,
  flagged.
- BAUTISTA (classes 3A and 3B pooled): 194/40 = 4.85; 171/40 = 4.275 -> 4.28 (half up); 133/40 = 3.325 -> 3.33.
  (4.85 + 4.28 + 3.33)/3 = 4.1533 -> 4.16 VS. Personality is S but Overall is VS, so not flagged.
- CRUZ: 50/10 = 5.00; 42/10 = 4.20 (O starts at 4.20); 41/10 = 4.10. 13.30/3 = 4.4333 -> 4.44 O.
- DELA CRUZ: 35/20 = 1.75 U; 36/20 = 1.80 F (F starts at 1.80); 52/20 = 2.60 S (S starts at 2.60).
  6.15/3 = 2.05 exactly: rounding up leaves it 2.05 F, flagged.

## `bautista-items.csv`, by hand

Each item's four scores (s1, s2, s5, s6) added and divided by 4. Response rate: 4 counted forms out of 8 students
due (s3's form was voided, s4 never submitted, s7 and s8 never started) = 50.0%.

Each of BAUTISTA's classes has only 2 counted forms, under the minimum of 3 for showing a class's means
(docs/DECISIONS.md 70), so the per-class rows say "hidden"; the 4 pooled forms show item means and comments.
