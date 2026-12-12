import { Card } from "@/components/student/Card";
import { ProgressBar } from "@/components/student/ProgressBar";
import { StatusChip } from "@/components/student/StatusChip";
import { CampusSeal } from "@/components/ui/CampusSeal";
import { Icon } from "@/components/ui/Icon";
import { byInstructor, progress } from "@/modules/forms/summary";
import { SAMPLE_FORMS } from "@/modules/landing/content";

/**
 * A picture of My Forms, built from the same pieces as the real screen, so students recognise it after they sign
 * in. One image to screen readers; nothing in it can be focused or tapped.
 */
export function PhonePreview() {
  const p = progress(SAMPLE_FORMS);
  const groups = byInstructor(SAMPLE_FORMS).slice(0, 2);
  return (
    <figure className="flex flex-col items-center gap-gutter-md rounded-xl bg-primary-container px-gutter-lg py-gutter-xl">
      <div
        role="img"
        aria-label={`Sample My Forms screen: each class shows Not started, In progress or Done, and the bar says ${p.done} of ${p.total} forms done.`}
        className="w-full max-w-80 overflow-hidden rounded-xl border-4 border-on-primary-container/80 bg-surface"
      >
        <div aria-hidden="true">
          <div className="flex h-14 items-center gap-gutter-sm border-b border-outline-variant/50 px-gutter-lg">
            <CampusSeal size={28} />
            <span className="font-title text-title-md text-on-surface">My Forms</span>
            <Icon name="notifications" className="ml-auto text-[20px] text-on-surface-variant" />
          </div>
          <div className="flex flex-col gap-gutter-md px-gutter-lg py-gutter-md">
            {groups.map((g) => (
              <div key={g.instructor} className="flex flex-col gap-gutter-sm">
                <p className="font-title text-title-sm text-on-surface">{g.instructor}</p>
                {g.cards.map((c) => (
                  <Card key={c.classId} as="div" className="p-gutter-md">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex min-w-0 flex-col">
                        <span className="font-label text-label-md text-primary">{c.courseCode}</span>
                        <span className="font-title text-title-sm text-on-surface">{c.title}</span>
                      </div>
                      <StatusChip status={c.status} className="shrink-0" />
                    </div>
                    {c.status === "in_progress" && <ProgressBar value={c.answered} max={30} />}
                  </Card>
                ))}
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-gutter-sm border-t border-outline-variant/50 px-gutter-lg py-gutter-md">
            <div className="flex items-baseline justify-between">
              <span className="font-title text-title-sm text-on-surface">
                {p.done} of {p.total} forms done
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">about {p.minutesLeft} min left</span>
            </div>
            <ProgressBar value={p.done} max={p.total} />
            <span className="flex h-10 items-center justify-center gap-gutter-sm rounded-full bg-primary font-label text-label-lg text-on-primary">
              <Icon name="arrow_forward" className="text-[18px]" />
              Continue: {p.next?.courseCode}
            </span>
          </div>
        </div>
      </div>
      <figcaption className="font-body text-body-sm text-on-primary-container">Sample screen</figcaption>
    </figure>
  );
}
