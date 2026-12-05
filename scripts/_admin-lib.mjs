// Shared by create-admin.mjs and reset-admin.mjs. Runs on your PC with the service-role key; never in the app.
import { randomInt } from "node:crypto";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

const isPlaceholder = (v) => !v || /placeholder|your-project-ref|change-me/i.test(v);

export function die(message) {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

/** Service-role client from .env.local (run with `node --env-file=.env.local ...`). */
export function serviceClient() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (isPlaceholder(url) || isPlaceholder(key)) {
    die("Supabase is not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** --email, --name, --title. */
export function args(spec) {
  try {
    return parseArgs({ options: spec, strict: true }).values;
  } catch (e) {
    die(e.message);
  }
}

export const normaliseEmail = (email) =>
  String(email ?? "")
    .trim()
    .toLowerCase();
export const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// No 0/O, 1/l/I: the temporary password is read out or written on paper.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";

/** e.g. "h7Kq-2mXp-Rt9w-Ab3e": 16 random characters (~90 bits), 19 with dashes, over the 12-character minimum. */
export function tempPassword() {
  const chars = Array.from({ length: 16 }, () => ALPHABET[randomInt(ALPHABET.length)]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}

export async function auditSystem(supabase, action, target, detail) {
  const { error } = await supabase.from("audit_log").insert({ actor: "system", action, target, detail });
  if (error) console.warn(`  (audit log write failed: ${error.message})`);
}

export function printPassword(email, password) {
  console.log(`
  Email:               ${email}
  Temporary password:  ${password}

  Hand this over in person. On first sign-in at /admin/login they set up an
  authenticator app, then choose their own password (12+ characters).
`);
}
