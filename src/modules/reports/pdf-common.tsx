// Renamed: a PDF picture has no alt text, and the lint rule for web <Image> elements would ask for one.
import { Font, Image as PdfImage, StyleSheet, Text, View } from "@react-pdf/renderer";
import { CAMPUS_ADDRESS, SAO_EMAIL } from "@/lib/campus";
import { BAGONG_PNG, RANKINGS_PNG, SEAL_PNG } from "./report-images";

/**
 * Shared pieces of LEAF's printed reports: long bond paper, the letterhead (page 1 only) and the rankings footer
 * (every page), as on the SAO's printed report (docs/templates/SAST-CONSOLIDATED-REPORT-TEMPLATE.md).
 * PDFs can't read the CSS theme, so their few colours live here. Built-in fonts only (no download, no files):
 * Helvetica for words, Courier for numbers (docs/SPEC.md > Consolidated report). The logos are PNG data URIs
 * made by scripts/gen-report-images.py.
 */

/** Long bond, 8.5 x 13 in, in points. */
export const LONG_BOND: [number, number] = [612, 936];

export const PDF_COLOURS = {
  ink: "#000000",
  muted: "#444444",
  rule: "#7F7F7F",
  head: "#E6E6E6",
  /** Overall S or lower is highlighted yellow, as on the SAO's own report. */
  flag: "#FFF2A8",
} as const;

/**
 * The official CTU Danao letterhead with the Student Affairs Office line (docs/templates: the SAO's printed SAST
 * Consolidated Report). Contacts are the SAO's, as on its printed report. Change these lines to update every report.
 */
export const LETTERHEAD = {
  country: "Republic of the Philippines",
  university: "CEBU TECHNOLOGICAL UNIVERSITY",
  campus: "DANAO CAMPUS",
  address: `${CAMPUS_ADDRESS}, Philippines`,
  web: "Website: http://www.ctu.edu.ph",
  email: `Email: ${SAO_EMAIL}`,
  phone: "Phone: (+6332) 354 3660 local 109 / +63 917 317 0329",
  office: "STUDENT AFFAIRS OFFICE",
} as const;

export const SAST_TITLE = "STUDENTS' ASSESSMENT SURVEY FOR TEACHERS (SAST)";

/** Rankings strip across the 540-point text width, plus one small line of text under it. */
const RANKINGS_H = (540 * RANKINGS_PNG.height) / RANKINGS_PNG.width;
/** Bottom padding of every report page: the footer's height and a gap above it. */
export const FOOTER_SPACE = 8 + 12 + RANKINGS_H + 14;

// Names and statements never break into hyphenated pieces.
Font.registerHyphenationCallback((word) => [word]);

export const base = StyleSheet.create({
  page: {
    paddingTop: 30,
    paddingBottom: FOOTER_SPACE,
    paddingHorizontal: 36,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: PDF_COLOURS.ink,
  },
  num: { fontFamily: "Courier" },
  bold: { fontFamily: "Helvetica-Bold" },
  footer: {
    position: "absolute",
    bottom: 8,
    left: 36,
    right: 36,
  },
  footerText: {
    marginTop: 4,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 6.5,
    color: PDF_COLOURS.muted,
  },
});

/** Letterhead, 100 points with the rule and gap: seal left, Bagong Pilipinas right, the campus lines centred. */
export function Letterhead() {
  const L = LETTERHEAD;
  return (
    <View
      style={{
        height: 94,
        flexDirection: "row",
        alignItems: "center",
        borderBottomWidth: 1,
        borderBottomColor: PDF_COLOURS.ink,
        marginBottom: 6,
      }}
    >
      <View style={{ width: 100, paddingLeft: 4, justifyContent: "center" }}>
        <PdfImage src={SEAL_PNG.uri} style={{ width: 86, height: 86 }} />
      </View>
      <View style={{ flex: 1, alignItems: "center" }}>
        <Text style={{ fontSize: 10.5 }}>{L.country}</Text>
        <Text style={{ fontSize: 13.5, fontFamily: "Helvetica-Bold" }}>{L.university}</Text>
        <Text style={{ fontSize: 11.5 }}>{L.campus}</Text>
        <Text style={{ fontSize: 11.5 }}>{L.address}</Text>
        <Text style={{ fontSize: 8.5 }}>
          {L.web}
          {"   "}
          {L.email}
        </Text>
        <Text style={{ fontSize: 8.5 }}>{L.phone}</Text>
        <Text style={{ fontSize: 11.5, marginTop: 7 }}>{L.office}</Text>
      </View>
      <View style={{ width: 100, alignItems: "flex-end", paddingRight: 8 }}>
        <PdfImage src={BAGONG_PNG.uri} style={{ width: 70, height: (70 * BAGONG_PNG.height) / BAGONG_PNG.width }} />
      </View>
    </View>
  );
}

export type TitleLine = { text: string; bold?: boolean; size?: number };

/** Centred title lines under the letterhead: 1.25 x their size each (10 points by default). */
export function TitleBlock({ lines }: { lines: TitleLine[] }) {
  return (
    <View style={{ alignItems: "center", marginBottom: 8 }}>
      {lines.map((l, i) => {
        const size = l.size ?? 10;
        return (
          <Text
            key={i}
            style={{ fontSize: size, height: size * 1.25, fontFamily: l.bold ? "Helvetica-Bold" : "Helvetica" }}
          >
            {l.text}
          </Text>
        );
      })}
    </View>
  );
}

/** Every page: the university's rankings strip, then the report's name and the page number in small print. */
export function ReportFooter({ text }: { text: string }) {
  return (
    <View style={base.footer} fixed>
      <PdfImage src={RANKINGS_PNG.uri} style={{ width: 540, height: RANKINGS_H }} />
      <View style={base.footerText}>
        <Text>{text}</Text>
        <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
      </View>
    </View>
  );
}
