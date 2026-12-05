import { TopBar } from "@/components/sao/TopBar";
import { requireAdmin } from "@/lib/auth/admin";
import { signOut } from "../(signin)/actions";

/** TopBar with the signed-in SAO and the sign-out button. Every admin page starts with this. */
export async function AdminTopBar(props: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  const admin = await requireAdmin();
  return <TopBar {...props} admin={{ name: admin.displayName, title: admin.title }} signOut={signOut} />;
}
