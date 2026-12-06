import { Sidebar } from "@/components/sao/Sidebar";
import { requireAdmin } from "@/lib/auth/admin";
import { signOut } from "../(signin)/actions";

/**
 * The signed-in SAO shell: 240px sidebar (grouped pages, the signed-in SAO and Sign out), page on the right.
 * requireAdmin() here keeps every page behind the gate; pages and actions still call it themselves.
 */
export default async function AdminShellLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="flex min-h-dvh">
      <Sidebar admin={{ name: admin.displayName, title: admin.title }} signOut={signOut} />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
