import type { IconName } from "@/components/ui/icon-names";

export type NavItem = { href: string; label: string; icon: IconName };

/**
 * The sidebar, grouped by what the SAO is doing: the dashboard on its own, then the data, running an
 * evaluation, its results, and support and settings together at the end.
 */
export const SAO_NAV_GROUPS: { label: string | null; items: NavItem[] }[] = [
  { label: null, items: [{ href: "/admin", label: "Dashboard", icon: "dashboard" }] },
  {
    label: "Data",
    items: [
      { href: "/admin/imports", label: "Imports", icon: "upload_file" },
      { href: "/admin/records", label: "Records", icon: "folder_shared" },
    ],
  },
  {
    label: "Evaluation",
    items: [
      { href: "/admin/periods", label: "Evaluation Periods", icon: "calendar_month" },
      { href: "/admin/progress", label: "Progress", icon: "donut_large" },
    ],
  },
  {
    label: "Results",
    items: [
      { href: "/admin/results", label: "Results", icon: "analytics" },
      { href: "/admin/reports", label: "Reports", icon: "description" },
    ],
  },
  {
    label: "Support",
    items: [
      { href: "/admin/receipts", label: "Check a Receipt", icon: "verified_user" },
      { href: "/admin/problem-reports", label: "Problem Reports", icon: "report_problem" },
      { href: "/admin/settings", label: "Settings", icon: "settings" },
    ],
  },
];

/** Every destination, in sidebar order. */
export const SAO_NAV: NavItem[] = SAO_NAV_GROUPS.flatMap((g) => g.items);

/** Dashboard is exact; every other item also owns its sub-pages. */
export const isActive = (href: string, pathname: string) =>
  href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
