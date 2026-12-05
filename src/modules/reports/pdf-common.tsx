import { Font, StyleSheet, Text, View } from "@react-pdf/renderer";

/**
 * Shared pieces of LEAF's printed reports: long bond paper, the letterhead (page 1 only), the footer.
 * PDFs can't read the CSS theme, so their few colours live here. Built-in fonts only (no download, no files):
 * Helvetica for words, Courier for numbers (docs/SPEC.md > Consolidated report).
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
 * The letterhead, until the SAO sends their own (docs/SPEC.md > Open questions). Change these lines to update every
 * report.
 */
export const LETTERHEAD = [
  "Republic of the Philippines",
  "CEBU TECHNOLOGICAL UNIVERSITY",
  "DANAO CAMPUS",
  "Office of Student Affairs and Services",
] as const;

export const SAST_TITLE = "STUDENTS' ASSESSMENT SURVEY FOR TEACHERS (SAST)";

// Names and statements never break into hyphenated pieces.
Font.registerHyphenationCallback((word) => [word]);

export const base = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 44,
    paddingHorizontal: 36,
    fontFamily: "Helvetica",
    fontSize: 9,
    color: PDF_COLOURS.ink,
  },
  num: { fontFamily: "Courier" },
  bold: { fontFamily: "Helvetica-Bold" },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 36,
    right: 36,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: PDF_COLOURS.muted,
  },
});

/** Letterhead: 62 points tall, so the college report's page-1 row count holds. */
export function Letterhead() {
  return (
    <View
      style={{
        height: 62,
        alignItems: "center",
        borderBottomWidth: 1,
        borderBottomColor: PDF_COLOURS.ink,
        marginBottom: 8,
      }}
    >
      <Text style={{ fontSize: 9 }}>{LETTERHEAD[0]}</Text>
      <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold", marginTop: 2 }}>{LETTERHEAD[1]}</Text>
      <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", marginTop: 1 }}>{LETTERHEAD[2]}</Text>
      <Text style={{ fontSize: 9, marginTop: 2 }}>{LETTERHEAD[3]}</Text>
    </View>
  );
}

/** Centred title lines under the letterhead: 13 points each. */
export function TitleBlock({ lines }: { lines: { text: string; bold?: boolean }[] }) {
  return (
    <View style={{ alignItems: "center", marginBottom: 8 }}>
      {lines.map((l, i) => (
        <Text key={i} style={{ fontSize: 10, height: 13, fontFamily: l.bold ? "Helvetica-Bold" : "Helvetica" }}>
          {l.text}
        </Text>
      ))}
    </View>
  );
}
