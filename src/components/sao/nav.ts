import type { IconName } from "@/components/ui/icon-names";

/** The 9 sidebar destinations, in the order of dashboard/code.html. */
export const SAO_NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard" },
  { href: "/admin/imports", label: "Imports", icon: "upload_file" },
  { href: "/admin/records", label: "Records", icon: "folder_shared" },
  { href: "/admin/periods", label: "Evaluation Periods", icon: "calendar_month" },
  { href: "/admin/progress", label: "Progress", icon: "donut_large" },
  { href: "/admin/results", label: "Results", icon: "analytics" },
  { href: "/admin/reports", label: "Reports", icon: "description" },
  { href: "/admin/problem-reports", label: "Problem Reports", icon: "report_problem" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

/** Dashboard is exact; every other item also owns its sub-pages. */
export const isActive = (href: string, pathname: string) =>
  href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
