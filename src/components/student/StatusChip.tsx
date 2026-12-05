import { cx } from "@/components/ui/cx";

export type FormStatus = "not_started" | "in_progress" | "done" | "not_mine";

const STYLE: Record<FormStatus, { label: string; cls: string }> = {
  not_started: { label: "Not started", cls: "bg-surface-container-highest text-on-surface-variant" },
  in_progress: { label: "In progress", cls: "bg-warning-container text-on-warning-container" },
  done: { label: "Done", cls: "bg-success-container text-on-success-container" },
  not_mine: { label: "Not my class", cls: "bg-surface-container-high text-on-surface-variant" },
};

/** Status chip on My forms cards (8px radius, label-sm). */
export function StatusChip({ status, className }: { status: FormStatus; className?: string }) {
  const s = STYLE[status];
  return (
    <span className={cx("rounded-sm px-gutter-sm py-0.5 font-label text-label-sm", s.cls, className)}>{s.label}</span>
  );
}
