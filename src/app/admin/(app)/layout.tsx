import { Sidebar } from "@/components/sao/Sidebar";
import { requireAdmin } from "@/lib/auth/admin";
import { activePeriod } from "@/modules/periods/active";

/**
 * The signed-in SAO shell (dashboard/code.html): 240px sidebar with the active-period pill, page on the right.
 * requireAdmin() here keeps every page behind the gate; pages and actions still call it themselves.
 */
export default async function AdminShellLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const period = await activePeriod();
  return (
    <div className="flex min-h-dvh">
      <Sidebar period={period} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
