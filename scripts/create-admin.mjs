// Creates an SAO admin account: a Supabase Auth user with a temporary password plus its admins row.
// Run once per environment for the first SAO; add the rest from Settings so a lost phone can't lock everyone out.
//
//   pnpm admin:create --email maria.santos@ctu.edu.ph --name "Maria Santos" [--title "SAST Focal Person"]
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

const opts = args({
  email: { type: "string" },
  name: { type: "string" },
  title: { type: "string" },
});
const email = normaliseEmail(opts.email);
const name = String(opts.name ?? "").trim();
const title = opts.title?.trim() || null;
if (!isEmail(email) || !name) {
  die('Usage: pnpm admin:create --email someone@ctu.edu.ph --name "Full Name" [--title "Label"]');
}

const supabase = serviceClient();
const password = tempPassword();

const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
if (error) {
  die(
    error.code === "email_exists"
      ? `${email} already has an account. To give it a new temporary password, run: pnpm admin:reset --email ${email}`
      : `Couldn't create the user: ${error.message}`,
  );
}

const { error: rowError } = await supabase
  .from("admins")
  .insert({ user_id: data.user.id, email, display_name: name, title, must_choose_password: true });
if (rowError) {
  await supabase.auth.admin.deleteUser(data.user.id); // don't leave a sign-in with no admins row
  die(`Couldn't add the admins row (the user was removed again): ${rowError.message}`);
}

await auditSystem(supabase, "admin.create", email, { display_name: name, title, via: "scripts/create-admin.mjs" });
console.log(`\n  Created SAO admin ${name}.`);
printPassword(email, password);
