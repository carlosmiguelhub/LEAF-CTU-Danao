import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";

const TONES = {
  error: { cls: "bg-error-container text-on-error-container", icon: "error" },
  info: { cls: "bg-secondary-container text-on-secondary-container", icon: "info" },
  success: { cls: "bg-success-container text-on-success-container", icon: "check_circle" },
} as const;

/** Message box for the student side (M3 containers). Errors are announced to screen readers. */
export function StudentNotice({
  tone = "info",
  children,
  className,
}: {
  tone?: keyof typeof TONES;
  children: React.ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx("flex items-start gap-gutter-sm rounded-sm p-gutter-md font-body text-body-md", t.cls, className)}
    >
      <Icon name={t.icon} className="mt-px shrink-0 text-[20px]" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
