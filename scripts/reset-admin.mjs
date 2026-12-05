// Emergency reset for when no SAO can sign in (docs/SPEC.md > Staff accounts, step 8): gives the account a new
// temporary password and removes its authenticator, so the next sign-in sets both up again.
// Normally one SAO resets another from Settings instead.
//
//   pnpm admin:reset --email maria.santos@ctu.edu.ph
import {
  args,
  auditSystem,
  die,
  isEmail,
  normaliseEmail,
  printPassword,
  serviceClient,
  tempPassword,
} from "./_admin-lib.mjs";

const opts = args({ email: { type: "string" } });
const email = normaliseEmail(opts.email);
if (!isEmail(email)) die("Usage: pnpm admin:reset --email someone@ctu.edu.ph");

const supabase = serviceClient();

const { data: admin, error } = await supabase
  .from("admins")
  .select("user_id, display_name")
  .eq("email", email)
  .maybeSingle();
if (error) die(`Couldn't look up the admin: ${error.message}`);
if (!admin) die(`${email} is not an SAO admin. To add one, run: pnpm admin:create --email ${email} --name "..."`);

const password = tempPassword();
const { error: pwError } = await supabase.auth.admin.updateUserById(admin.user_id, { password });
if (pwError) die(`Couldn't set the temporary password: ${pwError.message}`);

const { data: factors, error: listError } = await supabase.auth.admin.mfa.listFactors({ userId: admin.user_id });
if (listError) die(`Password reset, but couldn't list authenticators: ${listError.message}`);
for (const f of factors.factors) {
  const { error: delError } = await supabase.auth.admin.mfa.deleteFactor({ id: f.id, userId: admin.user_id });
  if (delError) die(`Password reset, but couldn't remove authenticator ${f.id}: ${delError.message}`);
}

const { error: flagError } = await supabase
  .from("admins")
  .update({ must_choose_password: true })
  .eq("user_id", admin.user_id);
if (flagError) die(`Couldn't flag the account to choose a new password: ${flagError.message}`);

await auditSystem(supabase, "admin.reset", email, {
  factors_removed: factors.factors.length,
  via: "scripts/reset-admin.mjs",
});
console.log(
  `\n  Reset ${admin.display_name}: new temporary password, ${factors.factors.length} authenticator(s) removed.`,
);
printPassword(email, password);
