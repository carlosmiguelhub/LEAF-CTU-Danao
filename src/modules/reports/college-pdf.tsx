import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { type InstructorRow, byName } from "@/modules/results/table";
import { REPORT_LAYOUT, paginateReport } from "@/modules/results/report";
import { showMean } from "@/modules/sast/scoring";
import { LONG_BOND, Letterhead, PDF_COLOURS, ReportFooter, SAST_TITLE, TitleBlock, base } from "./pdf-common";
import { pdfText } from "./text";

/**
 * The per-college SAST Consolidated Report (docs/SPEC.md > Consolidated report), laid out like the SAO's printed
 * report (docs/templates/SAST-CONSOLIDATED-REPORT-TEMPLATE.md): one row per instructor with counted forms,
 * alphabetical, numbered; Management, Performance, Personality and Overall, mean and VD each; the Overall VD cell
 * yellow when it is S or lower. Pages are laid out by paginateReport, so every row has a fixed height.
 */

export type CollegeReportData = {
  college: { code: string; name: string };
  /** "2026-2027 (1st Semester)": reportSemesterLabel. */
  semester: string;
  /** The college's instructors with counted forms, any order. */
  rows: readonly InstructorRow[];
  /** When it was made, already in Manila time. */
  generated: string;
};

const ROW_H = 11.5;
const HEAD_ROW_H = 11;
/** Column widths in points, as on the SAO's report; they add up to the 540-point text width. */
const W = { no: 35, name: 187, mean: 43.5, vd: 36 };
const GROUPS = ["MANAGEMENT", "PERFORMANCE", "PERSONALITY", "OVERALL"] as const;
const LINE = { width: 0.5, color: PDF_COLOURS.ink };

/**
 * Name size: 8 pt, smaller for long names (Helvetica capitals average about 0.68 em), never under 6 pt; a name
 * that still doesn't fit ends in "…" so the row keeps its height.
 */
export const nameSize = (name: string) =>
  Math.max(6, Math.min(8, Math.floor(((W.name - 6) / (name.length * 0.68)) * 4) / 4));

/** react-pdf's layout reads maxLines from the style, though its types don't list it. */
const ONE_LINE = { maxLines: 1 } as Record<never, never>;

const cell = (width: number, last = false) => ({
  width,
  borderRightWidth: last ? 0 : LINE.width,
  borderRightColor: LINE.color,
  justifyContent: "center" as const,
  paddingHorizontal: 3,
});

const head = { fontFamily: "Courier-Bold", fontSize: 7 };

function TableHead() {
  return (
    <View
      style={{
        flexDirection: "row",
        height: HEAD_ROW_H * 2,
        borderWidth: LINE.width,
        borderColor: LINE.color,
        ...head,
      }}
    >
      <View style={{ ...cell(W.no), justifyContent: "flex-start", paddingTop: 1 }}>
        <Text>Ref.</Text>
        <Text>No.</Text>
      </View>
      <View style={{ ...cell(W.name), alignItems: "center" }}>
        <Text>Names of Instructors</Text>
      </View>
      {GROUPS.map((g, i) => (
        <View
          key={g}
          style={{ width: W.mean + W.vd, borderRightWidth: i === 3 ? 0 : LINE.width, borderColor: LINE.color }}
        >
          <View
            style={{
              height: HEAD_ROW_H,
              alignItems: "center",
              justifyContent: "center",
              borderBottomWidth: LINE.width,
              borderColor: LINE.color,
            }}
          >
            <Text>{g}</Text>
          </View>
          <View style={{ height: HEAD_ROW_H - LINE.width, flexDirection: "row" }}>
            <View style={{ ...cell(W.mean), alignItems: "center" }}>
              <Text>Mean</Text>
            </View>
            <View style={{ ...cell(W.vd, true), alignItems: "center" }}>
              <Text>VD</Text>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

function Row({ no, row }: { no: number; row: InstructorRow }) {
  const scores = [...row.result.parts, row.result.overall];
  return (
    <View
      style={{
        flexDirection: "row",
        height: ROW_H,
        borderLeftWidth: LINE.width,
        borderRightWidth: LINE.width,
        borderBottomWidth: LINE.width,
        borderColor: LINE.color,
        fontSize: 8,
      }}
    >
      <View style={{ ...cell(W.no), alignItems: "center" }}>
        <Text style={base.num}>{no}</Text>
      </View>
      <View style={cell(W.name)}>
        <Text style={{ fontSize: nameSize(row.name), textOverflow: "ellipsis", ...ONE_LINE }}>{pdfText(row.name)}</Text>
      </View>
      {scores.map((s, i) => (
        <View key={i} style={{ flexDirection: "row" }}>
          <View style={{ ...cell(W.mean), alignItems: "center" }}>
            <Text style={base.num}>{showMean(s.mean)}</Text>
          </View>
          <View
            style={{
              ...cell(W.vd, i === 3),
              alignItems: "center",
              backgroundColor: i === 3 && row.result.flagged ? PDF_COLOURS.flag : undefined,
            }}
          >
            <Text style={base.num}>{s.vd}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const SIGNERS = [
  { label: "Prepared by:", title: "SAST Focal Person" },
  { label: "Checked and Verified:", title: "Dean, Student Affairs and Services" },
  { label: "Certified Proper and In Order:", title: "Campus Director" },
] as const;

/** Legend and the three signatures: exactly REPORT_LAYOUT.signatureRows rows tall. */
function Signatures() {
  return (
    <View style={{ height: REPORT_LAYOUT.signatureRows * ROW_H, paddingTop: 5 }}>
      <Text style={{ fontSize: 7, color: PDF_COLOURS.muted }}>
        VD: O Outstanding (4.20-5.00) · VS Very Satisfactory (3.40-4.19) · S Satisfactory (2.60-3.39) · F Fair
        (1.80-2.59) · U Unsatisfactory (1.00-1.79). Highlighted: Overall S or lower.
      </Text>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 14 }}>
        {SIGNERS.map((s) => (
          <View key={s.label} style={{ width: 160 }}>
            <Text style={{ fontSize: 8.5 }}>{s.label}</Text>
            <View style={{ height: 30, borderBottomWidth: 0.75, borderColor: PDF_COLOURS.ink }} />
            <Text style={{ fontSize: 8.5, marginTop: 2, textAlign: "center" }}>{s.title}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function CollegeReport({ college, semester, rows, generated }: CollegeReportData) {
  const sorted = [...rows].sort(byName);
  const pages = paginateReport(sorted.length);
  const title = `SAST Consolidated Report · ${college.code} · ${semester}`;
  return (
    <Document title={title} author="LEAF · CTU Danao Student Affairs" subject={SAST_TITLE} creator="LEAF">
      {pages.map((p, i) => (
        <Page key={i} size={LONG_BOND} style={base.page}>
          {i === 0 && (
            <>
              <Letterhead />
              <TitleBlock
                lines={[
                  { text: pdfText(college.name.toUpperCase()), bold: true, size: 16 },
                  { text: SAST_TITLE, bold: true, size: 9 },
                  { text: "CONSOLIDATED REPORT", bold: true, size: 9 },
                  { text: semester, bold: true, size: 9 },
                ]}
              />
            </>
          )}
          <TableHead />
          {sorted.slice(p.start, p.end).map((row, k) => (
            <Row key={row.instructorId} no={p.start + k + 1} row={row} />
          ))}
          {p.signature && <Signatures />}
          <ReportFooter text={`${title} · generated ${generated}`} />
        </Page>
      ))}
    </Document>
  );
}

export const renderCollegeReport = (data: CollegeReportData): Promise<Buffer> =>
  renderToBuffer(<CollegeReport {...data} />);
