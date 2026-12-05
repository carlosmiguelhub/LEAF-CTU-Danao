/**
 * Where an SAO session stands, as a pure function so every rule is unit-tested (docs/SPEC.md > Staff accounts).
 * Order matters: signed in -> still active -> in the admins table -> has an authenticator -> passed it this
 * session (aal2) -> chose their own password. Only "ok" may see /admin.
 */

export type AdminStep = "login" | "idle" | "refused" | "enroll" | "verify" | "password" | "ok";

export type AdminFacts = {
  signedIn: boolean;
  /** No activity for 30 minutes, or no valid idle cookie for this session. */
  idle: boolean;
  /** Has a row in the admins table. Signing in to Supabase alone is not enough. */
  isAdmin: boolean;
  /** Has a verified TOTP factor. */
  hasFactor: boolean;
  /** The session's assurance level: aal2 once the TOTP code was entered this session. */
  aal: string | null;
  mustChoosePassword: boolean;
};

export function nextStep(f: AdminFacts): AdminStep {
  if (!f.signedIn) return "login";
  if (f.idle) return "idle";
  if (!f.isAdmin) return "refused";
  if (!f.hasFactor) return "enroll";
  if (f.aal !== "aal2") return "verify";
  if (f.mustChoosePassword) return "password";
  return "ok";
}

/** The page for each step. idle and refused land on the sign-in page with a note. */
export const STEP_PATH: Record<AdminStep, string> = {
  login: "/admin/login",
  idle: "/admin/login?reason=idle",
  refused: "/admin/login?reason=refused",
  enroll: "/admin/setup-2fa",
  verify: "/admin/verify",
  password: "/admin/new-password",
  ok: "/admin",
};

/** Sign-in pages, which the idle check and the admin shell leave alone. */
export const SIGN_IN_PATHS = ["/admin/login", "/admin/setup-2fa", "/admin/verify", "/admin/new-password"] as const;

/** Step N of 3 on a first sign-in (temporary password -> authenticator -> own password). */
export const FIRST_SIGN_IN_STEPS = 3;
