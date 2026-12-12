import { Card } from "@/components/student/Card";
import { CampusSeal } from "@/components/ui/CampusSeal";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { SAMPLE_FORMS } from "@/modules/landing/content";
import { ITEM_STEM, PARTS, SCALE, type Score } from "@/modules/sast/instrument";
import { PhoneFrame } from "./PhoneFrame";

/** Pictures of the rating form (RatingForm.tsx) and the receipt (receipt/page.tsx), so visitors can look inside. */

const part = PARTS[0]!;
const RATED: [index: number, score: Score | null][] = [
  [0, 5],
  [1, 4],
  [2, null],
];

export function RatingPreview() {
  const form = SAMPLE_FORMS[1]!;
  return (
    <PhoneFrame
      label={`Sample rating form: Part ${part.roman}, ${part.title}. Each statement has five buttons, ${SCALE.map((s) => `${s.value} ${s.label}`).join(", ")}.`}
      caption="Sample screen: the rating form"
    >
      <div className="flex flex-col gap-gutter-xs border-b border-outline-variant/50 px-gutter-lg py-gutter-md">
        <span className="font-title text-title-sm text-on-surface">
          {form.courseCode} · {form.instructor}
        </span>
        <span className="font-label text-label-md text-on-surface-variant">Step 1 of 4 · Part {part.roman}</span>
      </div>
      <div className="flex flex-col gap-gutter-md px-gutter-md py-gutter-md">
        <div className="flex flex-col px-gutter-xs">
          <span className="font-title text-title-md text-on-surface">
            Part {part.roman} · {part.title}
          </span>
          <span className="font-body text-body-sm text-on-surface-variant">{ITEM_STEM}</span>
        </div>
        {RATED.map(([i, score]) => {
          const item = part.items[i]!;
          return (
            <div
              key={item.no}
              className={cx(
                "flex flex-col gap-gutter-sm rounded-md border p-gutter-sm",
                score ? "border-outline-variant/60 bg-surface-container-low" : "border-outline-variant bg-surface",
              )}
            >
              <span className="font-body text-body-md text-on-surface">
                {item.no}. {item.text}
              </span>
              <span className="grid grid-cols-5 gap-gutter-xs">
                {SCALE.map((s) => (
                  <span
                    key={s.value}
                    className={cx(
                      "flex h-11 min-w-0 flex-col items-center justify-center rounded-sm border",
                      s.value === score
                        ? "border-primary bg-primary text-on-primary"
                        : "border-outline-variant bg-surface text-on-surface",
                    )}
                  >
                    <span className="font-title text-title-md leading-none">{s.value}</span>
                    <span className="mt-0.5 font-label text-[9px] leading-none tracking-tight">{s.short}</span>
                  </span>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </PhoneFrame>
  );
}

export function ReceiptPreview() {
  const total = SAMPLE_FORMS.length;
  return (
    <PhoneFrame
      label={`Sample receipt: Evaluation complete, ${total} of ${total} forms submitted, with a receipt code. It shows no ratings or comments.`}
      caption="Sample screen: the receipt"
    >
      <div className="flex h-14 items-center gap-gutter-sm border-b border-outline-variant/50 px-gutter-lg">
        <Icon name="arrow_back" className="text-[20px] text-on-surface" />
        <span className="font-title text-title-md text-on-surface">Receipt</span>
      </div>
      <div className="flex flex-col gap-gutter-md px-gutter-md py-gutter-md">
        <Card as="div" className="gap-gutter-md p-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <CampusSeal size={36} />
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-on-surface-variant">CTU Danao · LEAF</span>
              <span className="flex items-center gap-gutter-xs font-title text-title-md text-on-surface">
                <Icon name="check_circle" filled className="text-[18px] text-success" /> Evaluation complete
              </span>
            </div>
          </div>
          <span className="font-label text-label-md text-on-surface">
            {total} of {total} forms submitted
          </span>
          <div className="flex flex-col divide-y divide-outline-variant/60 border-y border-outline-variant/60">
            {SAMPLE_FORMS.map((c) => (
              <span
                key={c.classId}
                className="flex items-center justify-between gap-gutter-sm py-gutter-xs font-body text-body-sm text-on-surface-variant"
              >
                <span>
                  {c.courseCode} · {c.instructor}
                </span>
                <span>Submitted</span>
              </span>
            ))}
          </div>
          <div className="flex flex-col items-center rounded-md border border-outline bg-surface p-gutter-sm">
            <span className="font-label text-label-sm text-on-surface-variant">Receipt code</span>
            <span className="font-mono text-title-lg text-on-surface">LEAF-XXXX-XXXX</span>
          </div>
          <span className="text-center font-body text-body-sm text-on-surface-variant">
            No ratings or comments are shown
          </span>
        </Card>
        <span className="flex h-10 items-center justify-center gap-gutter-sm rounded-full bg-primary font-label text-label-lg text-on-primary">
          <Icon name="download" className="text-[18px]" />
          Download PDF
        </span>
      </div>
    </PhoneFrame>
  );
}
