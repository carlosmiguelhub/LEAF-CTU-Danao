import type { PeriodStatus } from "@/modules/periods/label";

/** Status pill tones, matching the sidebar's active-period pill. */
export const STATUS: Record<PeriodStatus, { label: string; tone: "neutral" | "success" | "warning" | "danger" }> = {
  draft: { label: "Draft", tone: "neutral" },
  open: { label: "Open", tone: "success" },
  closed: { label: "Closed", tone: "warning" },
  cancelled: { label: "Cancelled", tone: "danger" },
};
