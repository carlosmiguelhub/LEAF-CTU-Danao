import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { LETTERHEAD, PDF_COLOURS, base } from "@/modules/reports/pdf-common";
import { pdfText } from "@/modules/reports/text";

/**
 * The completion receipt as a one-page A5 PDF, for the student to keep on their phone or print. Built only for a
 * complete receipt (the route refuses otherwise). Lists what was submitted and when; never a score or an answer.
 */

export type ReceiptPdfData = {
  name: string;
  studentId: string;
  sections: string;
  period: string;
  lines: { courseCode: string; instructor: string; submitted: string | null }[];
  done: number;
  total: number;
  code: string;
  issued: string;
};

/** A5 in points. */
const A5: [number, number] = [420, 595];

function ReceiptDoc(d: ReceiptPdfData) {
  return (
    <Document title={`LEAF receipt ${d.code}`} author="CTU Danao SAO" creator="LEAF">
      <Page size={A5} style={{ ...base.page, paddingTop: 36, paddingBottom: 44, paddingHorizontal: 32, fontSize: 9.5 }}>
        <View
          style={{ alignItems: "center", borderBottomWidth: 1, borderBottomColor: PDF_COLOURS.ink, paddingBottom: 6 }}
        >
          <Text style={{ fontSize: 8.5 }}>{LETTERHEAD.country}</Text>
          <Text style={{ fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 2 }}>{LETTERHEAD.university}</Text>
          <Text style={{ fontSize: 9.5, fontFamily: "Helvetica-Bold", marginTop: 1 }}>{LETTERHEAD.campus}</Text>
          <Text style={{ fontSize: 8.5, marginTop: 2 }}>{LETTERHEAD.office}</Text>
        </View>

        <View style={{ alignItems: "center", marginTop: 12, marginBottom: 12 }}>
          <Text style={{ fontSize: 13, fontFamily: "Helvetica-Bold" }}>EVALUATION COMPLETE</Text>
          <Text style={{ marginTop: 2, color: PDF_COLOURS.muted }}>LEAF faculty evaluation receipt</Text>
        </View>

        <View style={{ gap: 3, marginBottom: 12 }}>
          <Field label="Name" value={pdfText(d.name)} />
          <Field label="Student ID" value={d.studentId} mono />
          <Field label="Section" value={pdfText(d.sections)} />
          <Field label="Evaluation" value={pdfText(d.period)} />
        </View>

        <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 4 }}>
          {d.done} of {d.total} forms submitted
        </Text>
        <View style={{ borderTopWidth: 0.5, borderTopColor: PDF_COLOURS.rule }}>
          {d.lines.map((l, i) => (
            <View
              key={i}
              wrap={false}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 8,
                paddingVertical: 4,
                borderBottomWidth: 0.5,
                borderBottomColor: PDF_COLOURS.rule,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={base.bold}>{pdfText(l.courseCode)}</Text>
                <Text style={{ color: PDF_COLOURS.muted }}>{pdfText(l.instructor)}</Text>
              </View>
              <Text style={{ width: 160, textAlign: "right" }}>
                {l.submitted ? `Submitted ${l.submitted}` : "Removed: not my class"}
              </Text>
            </View>
          ))}
        </View>

        <View
          wrap={false}
          style={{ alignItems: "center", marginTop: 16, padding: 10, borderWidth: 1, borderColor: PDF_COLOURS.ink }}
        >
          <Text style={{ fontSize: 8.5, color: PDF_COLOURS.muted }}>Receipt code</Text>
          <Text style={{ ...base.num, fontSize: 18, fontFamily: "Courier-Bold", marginTop: 3 }}>{d.code}</Text>
          <Text style={{ fontSize: 8, color: PDF_COLOURS.muted, marginTop: 4, textAlign: "center" }}>
            The SAO can check this code with your Student ID.
          </Text>
        </View>

        <View style={{ ...base.footer, ...base.footerText, bottom: 20, left: 32, right: 32, fontSize: 7.5 }} fixed>
          <Text>Issued {d.issued}</Text>
          <Text>No ratings or comments are shown on this receipt.</Text>
        </View>
      </Page>
    </Document>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={{ flexDirection: "row" }}>
      <Text style={{ width: 70, color: PDF_COLOURS.muted }}>{label}</Text>
      <Text style={{ flex: 1, ...(mono ? base.num : {}) }}>{value}</Text>
    </View>
  );
}

export const renderReceipt = (data: ReceiptPdfData): Promise<Buffer> => renderToBuffer(<ReceiptDoc {...data} />);
