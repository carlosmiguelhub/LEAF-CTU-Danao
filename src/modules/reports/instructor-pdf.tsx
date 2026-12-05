import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { percent } from "@/modules/progress/summary";
import { type InstructorDetail, MIN_FORMS_FOR_DETAIL } from "@/modules/results/detail";
import { PARTS } from "@/modules/sast/instrument";
import { isFlagged, showMean, vdLabel } from "@/modules/sast/scoring";
import { LONG_BOND, Letterhead, PDF_COLOURS, SAST_TITLE, TitleBlock, base } from "./pdf-common";
import { pdfText } from "./text";

/**
 * One instructor's SAST report: their result (pooled over their classes), each class, the 30 item means and the
 * comments without names, in random order. Final results only; long bond like the college report.
 */

export type InstructorReportData = {
  detail: InstructorDetail;
  semester: string;
  generated: string;
};

const s = {
  h2: { fontFamily: "Helvetica-Bold", fontSize: 10, marginTop: 12, marginBottom: 4 },
  table: { borderTopWidth: 0.5, borderLeftWidth: 0.5, borderColor: PDF_COLOURS.rule },
  tr: { flexDirection: "row" as const, borderBottomWidth: 0.5, borderColor: PDF_COLOURS.rule },
  th: { backgroundColor: PDF_COLOURS.head, fontFamily: "Helvetica-Bold", fontSize: 8 },
  td: { paddingVertical: 2.5, paddingHorizontal: 4, borderRightWidth: 0.5, borderColor: PDF_COLOURS.rule },
};

/** A header row: its cells pass `head`, so they print in bold Helvetica, numeric columns included. */
function Head({ children }: { children: React.ReactNode }) {
  return (
    <View style={[s.tr, s.th]} wrap={false}>
      {children}
    </View>
  );
}

function Cell({
  w,
  num,
  bold,
  head,
  children,
}: {
  w: number | string;
  num?: boolean;
  bold?: boolean;
  head?: boolean;
  children: React.ReactNode;
}) {
  const font = head ? base.bold : num ? { fontFamily: bold ? "Courier-Bold" : "Courier" } : bold ? base.bold : {};
  return (
    <View style={{ ...s.td, width: w, alignItems: num ? "center" : "flex-start" }}>
      <Text style={font}>{children}</Text>
    </View>
  );
}

export function InstructorReport({ detail, semester, generated }: InstructorReportData) {
  const { person, result, classes, items, rate, comments, detailHidden } = detail;
  const name = pdfText(person.name);
  const footer = `SAST Instructor Report · ${name} · ${semester}`;
  return (
    <Document title={footer} author="LEAF · CTU Danao Student Affairs" subject={SAST_TITLE} creator="LEAF">
      <Page size={LONG_BOND} style={base.page}>
        <Letterhead />
        <TitleBlock
          lines={[{ text: SAST_TITLE, bold: true }, { text: "INSTRUCTOR REPORT", bold: true }, { text: semester }]}
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 4 }}>
          {[
            ["Instructor", name],
            ["Academic rank", pdfText(person.rank ?? "—")],
            ["College", pdfText(`${person.collegeName} (${person.collegeCode})`)],
            ["Respondents", `${result?.forms ?? 0} counted forms`],
            [
              "Response rate",
              `${percent(rate.submitted, rate.due).toFixed(1)}% (${rate.submitted} of ${rate.due} students)`,
            ],
          ].map(([k, v]) => (
            <View key={k} style={{ width: "50%", flexDirection: "row", marginBottom: 3 }}>
              <Text style={{ width: 120, color: PDF_COLOURS.muted }}>{k}:</Text>
              <Text style={{ ...base.bold, flex: 1 }}>{v}</Text>
            </View>
          ))}
        </View>

        {!result ? (
          <Text style={{ marginTop: 12 }}>No counted forms for this instructor in this period.</Text>
        ) : (
          <>
            <Text style={s.h2}>Result</Text>
            <View style={s.table}>
              <Head>
                <Cell head w="50%">
                  Part
                </Cell>
                <Cell head w="15%" num>
                  Mean
                </Cell>
                <Cell head w="35%">
                  Verbal description
                </Cell>
              </Head>
              {[
                ...result.parts.map((p) => ({ label: `${p.roman}. ${p.title}`, ...p, bold: false })),
                { label: "Overall", ...result.overall, bold: true },
              ].map((r) => (
                <View
                  key={r.label}
                  style={[s.tr, r.bold && result.flagged ? { backgroundColor: PDF_COLOURS.flag } : {}]}
                  wrap={false}
                >
                  <Cell w="50%" bold={r.bold}>
                    {r.label}
                  </Cell>
                  <Cell w="15%" num bold={r.bold}>
                    {showMean(r.mean)}
                  </Cell>
                  <Cell w="35%" bold={r.bold}>
                    {r.vd} · {vdLabel(r.vd)}
                  </Cell>
                </View>
              ))}
            </View>
            <Text style={{ fontSize: 7.5, color: PDF_COLOURS.muted, marginTop: 3 }}>
              Part means: sum of the part&apos;s scores ÷ answers, rounded half up. Overall: average of the three part
              means, rounded up. All counted forms from every class pooled together.
            </Text>

            <Text style={s.h2}>Per class</Text>
            <View style={s.table}>
              <Head>
                <Cell head w="15%">
                  Course
                </Cell>
                <Cell head w="21%">
                  Section
                </Cell>
                <Cell head w="12%" num>
                  Forms / due
                </Cell>
                {[...PARTS.map((p) => p.title), "Overall"].map((h) => (
                  <Cell head key={h} w="13%" num>
                    {h}
                  </Cell>
                ))}
              </Head>
              {classes.map((c) => (
                <View key={c.classId} style={s.tr} wrap={false}>
                  <Cell w="15%">{pdfText(c.courseCode)}</Cell>
                  <Cell w="21%">{pdfText(c.section)}</Cell>
                  <Cell w="12%" num>
                    {c.forms} / {c.due}
                  </Cell>
                  {c.result ? (
                    [...c.result.parts, c.result.overall].map((p, i) => (
                      <Cell key={i} w="13%" num bold={i === 3}>
                        {showMean(p.mean)} {p.vd}
                      </Cell>
                    ))
                  ) : (
                    <Cell w="52%">{c.hidden ? `Under ${MIN_FORMS_FOR_DETAIL} forms: means hidden` : "No forms"}</Cell>
                  )}
                </View>
              ))}
            </View>
            {classes.some((c) => c.hidden) && (
              <Text style={{ fontSize: 7.5, color: PDF_COLOURS.muted, marginTop: 3 }}>
                A class with fewer than {MIN_FORMS_FOR_DETAIL} forms shows no means, so no student can be picked out.
                Its forms still count in the result above.
              </Text>
            )}

            {detailHidden ? (
              <Text style={{ marginTop: 12 }}>
                Item means and comments are left out: fewer than {MIN_FORMS_FOR_DETAIL} forms are counted, so a student
                could be picked out from them.
              </Text>
            ) : (
              <>
                <Text style={s.h2}>Item means</Text>
                <View style={s.table}>
                  <Head>
                    <Cell head w="6%" num>
                      No.
                    </Cell>
                    <Cell head w="72%">
                      The Instructor / Professor...
                    </Cell>
                    <Cell head w="12%" num>
                      Mean
                    </Cell>
                    <Cell head w="10%" num>
                      VD
                    </Cell>
                  </Head>
                  {PARTS.map((part) => (
                    <View key={part.no}>
                      <View style={[s.tr, { backgroundColor: PDF_COLOURS.head }]} wrap={false}>
                        <Cell w="100%" bold>
                          {part.roman}. {part.title}
                        </Cell>
                      </View>
                      {items
                        .filter((it) => it.part === part.no)
                        .map((it) => (
                          <View
                            key={it.no}
                            style={[s.tr, isFlagged(it.mean) ? { backgroundColor: PDF_COLOURS.flag } : {}]}
                            wrap={false}
                          >
                            <Cell w="6%" num>
                              {it.no}
                            </Cell>
                            <Cell w="72%">{pdfText(it.text)}</Cell>
                            <Cell w="12%" num>
                              {showMean(it.mean)}
                            </Cell>
                            <Cell w="10%" num>
                              {it.vd}
                            </Cell>
                          </View>
                        ))}
                    </View>
                  ))}
                </View>

                <Text style={s.h2}>Comments and suggestions ({comments.length})</Text>
                <Text style={{ fontSize: 7.5, color: PDF_COLOURS.muted, marginBottom: 4 }}>
                  Written by students, shown without names and in random order.
                </Text>
                {comments.length === 0 ? (
                  <Text>No comments.</Text>
                ) : (
                  comments.map((c, i) => (
                    <View
                      key={i}
                      style={{ borderBottomWidth: 0.5, borderColor: PDF_COLOURS.rule, paddingVertical: 4 }}
                      wrap={false}
                    >
                      <Text>{pdfText(c)}</Text>
                    </View>
                  ))
                )}
              </>
            )}
          </>
        )}

        <View style={base.footer} fixed>
          <Text>
            {footer} · generated {generated}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export const renderInstructorReport = (data: InstructorReportData): Promise<Buffer> =>
  renderToBuffer(<InstructorReport {...data} />);
