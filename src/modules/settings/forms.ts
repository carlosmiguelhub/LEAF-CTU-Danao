import { z } from "zod";
import { ADMIN_PASSWORD_MIN } from "@/lib/auth/schemas";
import { AUDIT_AREAS, type AuditArea } from "@/modules/audit/describe";

/** Settings forms (settings/code.html). Every SAO has the same rights; a title is a label only. */

const name = z
  .string()
  .trim()
  .min(2, { error: "Enter their full name." })
  .max(80, { error: "Use 80 characters or fewer." });
const title = z
  .string()
  .trim()
  .max(60, { error: "Use 60 characters or fewer." })
  .transform((t) => t || null);

export const addAdminSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter their email address." })),
  display_name: name,
  title,
});

export const profileSchema = z.object({ display_name: name, title });

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, { error: "Enter your current password." }).max(200),
    password: z
      .string()
      .min(ADMIN_PASSWORD_MIN, { error: `Use at least ${ADMIN_PASSWORD_MIN} characters.` })
      .max(128, { error: "Use 128 characters or fewer." })
      .refine((p) => p.trim().length >= ADMIN_PASSWORD_MIN, {
        error: `Use at least ${ADMIN_PASSWORD_MIN} characters that aren't spaces.`,
      }),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { error: "The two passwords don't match.", path: ["confirm"] })
  .refine((v) => v.password !== v.current, { error: "Choose a password you haven't used here.", path: ["password"] });

export const signInMethodSchema = z.object({
  method: z.enum(["birthdate", "last_name"], { error: "Choose how students prove who they are." }),
});

export const SETTINGS_TABS = [
  { key: "accounts", label: "SAO accounts" },
  { key: "profile", label: "My profile" },
  { key: "students", label: "Student sign-in" },
  { key: "audit", label: "Audit log" },
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number]["key"];

export type SettingsParams = { tab: SettingsTab; edit: string | null; area: AuditArea | null; page: number };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function readSettingsParams(sp: Record<string, string | string[] | undefined>): SettingsParams {
  const tab = first(sp.tab);
  const edit = first(sp.edit);
  const area = first(sp.area);
  const page = Number(first(sp.page));
  return {
    tab: SETTINGS_TABS.some((t) => t.key === tab) ? (tab as SettingsTab) : "accounts",
    // "new" or a Supabase user id
    edit: edit && /^(new|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(edit) ? edit : null,
    area: AUDIT_AREAS.some((a) => a.key === area) ? (area as AuditArea) : null,
    page: Number.isInteger(page) && page > 1 && page < 1e6 ? page : 1,
  };
}

export function settingsHref(p: SettingsParams, change: Partial<SettingsParams> = {}): string {
  const next = { ...p, ...("tab" in change || "area" in change ? { page: 1 } : {}), ...change };
  if (change.tab && change.tab !== p.tab) Object.assign(next, { edit: null, area: null });
  const qs = new URLSearchParams();
  if (next.tab !== "accounts") qs.set("tab", next.tab);
  if (next.edit) qs.set("edit", next.edit);
  if (next.area) qs.set("area", next.area);
  if (next.page > 1) qs.set("page", String(next.page));
  const s = qs.toString();
  return `/admin/settings${s ? `?${s}` : ""}`;
}
