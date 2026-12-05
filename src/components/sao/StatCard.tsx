import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";

/** Dashboard stat tile: label + icon, a mono figure, optional chip, and a note (card-elevated). */
export function StatCard({
  label,
  icon,
  value,
  chip,
  note,
  tone = "primary",
}: {
  label: string;
  icon: IconName;
  value: React.ReactNode;
  chip?: { text: string; tone: "success" | "warning" | "danger" | "neutral" };
  note?: string;
  tone?: "primary" | "danger";
}) {
  return (
    <article className="flex h-full flex-col justify-between gap-3 rounded-lg border border-line bg-surface p-5">
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-label text-label-md text-ink-2">{label}</h2>
        <Icon name={icon} className={cx("text-[20px]", tone === "danger" ? "text-danger" : "text-primary")} />
      </header>
      <div className="flex items-baseline gap-2.5">
        <span className="font-mono text-mono-lg text-ink tabular-nums">{value}</span>
        {chip && <Chip tone={chip.tone}>{chip.text}</Chip>}
      </div>
      {note && <p className="font-body text-body-sm text-ink-2">{note}</p>}
    </article>
  );
}

const CHIP = {
  success: "bg-success-soft text-on-success-soft",
  warning: "bg-warning-soft text-on-warning-soft",
  danger: "bg-danger-soft text-on-danger-soft",
  neutral: "bg-surface-2 text-ink-2",
};

export function Chip({ tone, children }: { tone: keyof typeof CHIP; children: React.ReactNode }) {
  return (
    <span className={cx("rounded-full px-2 py-0.5 font-mono text-mono-sm tabular-nums", CHIP[tone])}>{children}</span>
  );
}
