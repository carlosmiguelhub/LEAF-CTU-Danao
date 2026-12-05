import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";

const TONES: Record<"danger" | "warning" | "info", { cls: string; icon: IconName }> = {
  danger: { cls: "border-danger/30 bg-danger-soft text-on-danger-soft", icon: "error" },
  warning: { cls: "border-warning/30 bg-warning-soft text-on-warning-soft", icon: "warning" },
  info: { cls: "border-primary/20 bg-primary-soft text-on-primary-soft", icon: "info" },
};

/** An inline message box: form errors, lockouts, "signed out after 30 minutes". */
export function Notice({
  tone,
  children,
  className,
}: {
  tone: keyof typeof TONES;
  children: React.ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cx("flex items-start gap-2.5 rounded border px-3 py-2.5 font-body text-body-sm", t.cls, className)}
    >
      <Icon name={t.icon} className="mt-px shrink-0 text-[18px]" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
