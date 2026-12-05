import "server-only";
import { db } from "@/lib/db/server";

/** SAO accounts for Settings. Admin pages only. */

export type AdminAccount = {
  userId: string;
  email: string;
  displayName: string;
  title: string | null;
  createdAt: string;
  /** Hasn't finished first sign-in (temporary password still in use). */
  waiting: boolean;
  /** A verified authenticator app is set up. */
  twoFactor: boolean;
  lastSignInAt: string | null;
};

export async function listAdmins(): Promise<AdminAccount[]> {
  const { data, error } = await db()
    .from("admins")
    .select("user_id, email, display_name, title, created_at, must_choose_password")
    .order("display_name");
  if (error) throw new Error(`admins: ${error.message}`);
  // A handful of accounts: asking Supabase Auth about each one is fine.
  return Promise.all(
    (data ?? []).map(async (a) => {
      const [factors, user] = await Promise.all([
        db().auth.admin.mfa.listFactors({ userId: a.user_id }),
        db().auth.admin.getUserById(a.user_id),
      ]);
      return {
        userId: a.user_id,
        email: a.email,
        displayName: a.display_name,
        title: a.title,
        createdAt: a.created_at,
        waiting: a.must_choose_password,
        twoFactor: (factors.data?.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified"),
        lastSignInAt: user.data.user?.last_sign_in_at ?? null,
      };
    }),
  );
}
