import { TopBar } from "@/components/sao/TopBar";
import { requireAdmin } from "@/lib/auth/admin";
import { activePeriod } from "@/modules/periods/active";

/** TopBar with the active period. Every admin page starts with this. */
export async function AdminTopBar(props: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  await requireAdmin();
  return <TopBar {...props} period={await activePeriod()} />;
}
