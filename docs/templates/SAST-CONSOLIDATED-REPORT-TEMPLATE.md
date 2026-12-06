# SAST Consolidated Report: reference template

Copied from the SAO's printed SAST Consolidated Report (College of Technology, 2025-2026 2nd Semester). All values are removed. This is the exact layout the college PDF should match.

Files in this folder:

- `sast-consolidated-report-template.html`: the blank template (open in a browser, print to long bond). Fill-in fields look like `{{COLLEGE_NAME}}`. Logos and footer are embedded, so the file works on its own.
- `sast-consolidated-report-template.pdf`: the same template as a 1-page long bond PDF (8.5 x 13 in).
- `images/`: `ctu-seal.png`, `bagong-pilipinas.png`, `footer-rankings.png`, and `header-cot-original.png` (the original College of Technology header, for reference).

## Header (page 1)

The official CTU Danao letterhead, with the office name changed from COLLEGE OF TECHNOLOGY to STUDENT AFFAIRS OFFICE.

Left: CTU seal (`images/ctu-seal.png`). Right: Bagong Pilipinas logo (`images/bagong-pilipinas.png`).

Centre, in this order:

1. Republic of the Philippines
2. **CEBU TECHNOLOGICAL UNIVERSITY**
3. DANAO CAMPUS
4. Sabang, Danao City, Cebu 6004, Philippines
5. Website: http://www.ctu.edu.ph   Email: cotdanao@ctu.edu.ph
6. Phone: (+6332) 354 3660 local 141 / +63 917 317 0329
7. STUDENT AFFAIRS OFFICE (regular weight, a little larger, space above)

Then a full-width black rule.

Note: lines 5 and 6 are the College of Technology contacts from the official header. The SAO's printed report used saodanao@ctu.edu.ph and loc. 109. Swap them if the SAO wants its own contacts.

## Footer (every page)

`images/footer-rankings.png`, full width at the bottom: ASEAN, THE World University Rankings 2023, THE Impact Rankings 2023, QS rated, WURI, TUV Rheinland ISO 9001:2015, Philippine Quality Award.

## Title block

1. **{{COLLEGE_NAME}}** (large, e.g. COLLEGE OF TECHNOLOGY)
2. **STUDENTS' ASSESSMENT SURVEY FOR TEACHERS (SAST)**
3. **CONSOLIDATED REPORT**
4. **{{school_year}} ({{semester}} Semester)**, e.g. `2025-2026 (2nd Semester)`

## Table

| Ref. No. | Names of Instructors | MANAGEMENT Mean | VD | PERFORMANCE Mean | VD | PERSONALITY Mean | VD | OVERALL Mean | VD |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

- Header row 1: `Ref. No.` and `Names of Instructors` span two rows; the four groups each span Mean + VD.
- Header row 2: `Mean`, `VD` (mixed case).
- Header and numbers in Courier; names in Arial/Helvetica.
- Names: `LAST, FIRST M.` in capitals, alphabetical. Means to 2 decimals. VD: O, VS, S, F, U.
- 56 rows on page 1.
- **Highlight:** only the OVERALL VD cell is yellow when it is S (or lower). The rest of the row stays white.

## Differences from LEAF's current college PDF (`src/modules/reports/college-pdf.tsx`, `pdf-common.tsx`)

LEAF already makes this report. To match the SAO's original exactly, these would change:

| Item | SAO original | LEAF now |
| --- | --- | --- |
| Logos | CTU seal left, Bagong Pilipinas right | none |
| Footer | rankings strip image | text footer (title, generated time, page number) |
| Address, website, e-mail, phone lines | present | missing |
| Office line | STUDENT AFFAIRS OFFICE | Office of Student Affairs and Services |
| Line under letterhead | black rule | black rule (same) |
| College name | large (about 16 pt) | 10 pt like the other title lines |
| Semester line | `2025-2026 (2nd Semester)`, bold | `First Semester, SY 2026-2027`, regular |
| Column 1 / 2 headings | Ref. No. / Names of Instructors | NO. / NAME OF INSTRUCTOR |
| Sub-headings | Mean / VD | MEAN / VD |
| Yellow highlight | OVERALL VD cell only | whole row |

Not visible in the photo (only page 1 was shown): the signature block and the VD legend. LEAF's spec puts them after the last row; keep them unless the SAO's page 2 says otherwise.
