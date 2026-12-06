import { cookies } from "next/headers";
import { AdminShell } from "@/components/sao/AdminShell";
import { NAV_COOKIE, navCollapsedFrom } from "@/components/sao/nav-state";
import { requireAdmin } from "@/lib/auth/admin";
import { signOut } from "../(signin)/actions";

/**
 * The signed-in SAO shell: the sidebar (grouped pages, the signed-in SAO and Sign out) beside the page from
 * 1024px, collapsible to icons; a slide-in menu below that. requireAdmin() here keeps every page behind the
 * gate; pages and actions still call it themselves.
 */
export default async function AdminShellLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const collapsed = navCollapsedFrom((await cookies()).get(NAV_COOKIE)?.value);
  return (
    <AdminShell admin={{ name: admin.displayName, title: admin.title }} signOut={signOut} initialCollapsed={collapsed}>
      {children}
    </AdminShell>
  );
}
