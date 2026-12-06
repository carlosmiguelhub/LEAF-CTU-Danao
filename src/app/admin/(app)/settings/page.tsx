import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, FormInput, SubmitButton } from "@/components/sao/ActionForm";
import { Badge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { type Column, DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { Pager } from "@/components/sao/Pager";
import { Select } from "@/components/sao/Select";
import { cx } from "@/components/ui/cx";
import { type Admin, requireAdmin } from "@/lib/auth/admin";
import { ADMIN_PASSWORD_MIN } from "@/lib/auth/schemas";
import { signInMethod } from "@/lib/auth/student";
import { formatDateTime } from "@/lib/format";
import { AUDIT_AREAS } from "@/modules/audit/describe";
import { AUDIT_PAGE, type AuditEntry, listAudit } from "@/modules/audit/server";
import { SETTINGS_TABS, type SettingsParams, readSettingsParams, settingsHref } from "@/modules/settings/forms";
import { type AdminAccount, listAdmins } from "@/modules/settings/server";
import { AdminTopBar } from "../AdminTopBar";
import { addAdmin, changeOwnPassword, removeAdmin, resetAdmin, saveProfile, setSignInMethod } from "./actions";

export const metadata: Metadata = { title: "Settings" };

/**
 * Settings (settings/code.html): SAO accounts, my profile and password, the student sign-in method and the
 * audit log. Every SAO has the same rights; titles are labels only.
 */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requireAdmin();
  const p = readSettingsParams(await searchParams);
  return (
    <>
      <AdminTopBar title="Settings" subtitle="SAO accounts, sign-in and the audit log" />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <nav
          aria-label="Settings"
          className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-line)] sm:gap-2"
        >
          {SETTINGS_TABS.map((t) => (
            <Link
              key={t.key}
              href={settingsHref(p, { tab: t.key })}
              aria-current={p.tab === t.key ? "page" : undefined}
              className={cx(
                "shrink-0 border-b-2 px-3 py-2 font-label text-label-lg whitespace-nowrap",
                p.tab === t.key ? "border-primary text-primary" : "border-transparent text-ink-2 hover:text-ink",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {p.tab === "accounts" && <Accounts p={p} me={me} />}
        {p.tab === "profile" && <Profile me={me} />}
        {p.tab === "students" && <StudentSignIn />}
        {p.tab === "audit" && <AuditLog p={p} />}
      </main>
    </>
  );
}

async function Accounts({ p, me }: { p: SettingsParams; me: Admin }) {
  const admins = await listAdmins();
  const open = p.edit && p.edit !== "new" ? (admins.find((a) => a.userId === p.edit) ?? null) : null;
  const columns: Column<AdminAccount>[] = [
    {
      key: "name",
      header: "Name",
      cell: (a) => (
        <span className="flex flex-col">
          <span className="font-body text-body-md text-ink">
            {a.displayName}
            {a.userId === me.userId && <span className="text-ink-2"> (you)</span>}
          </span>
          <span className="font-body text-body-sm text-ink-2">{a.title ?? "SAO"}</span>
        </span>
      ),
    },
    { key: "email", header: "Email", cell: (a) => <span className="font-mono text-mono-sm">{a.email}</span> },
    {
      key: "status",
      header: "Status",
      cell: (a) =>
        a.waiting ? (
          <Badge tone="warning">Waiting for first sign-in</Badge>
        ) : a.twoFactor ? (
          <Badge tone="success">2FA on</Badge>
        ) : (
          <Badge tone="danger">No 2FA</Badge>
        ),
    },
    {
      key: "last",
      header: "Last sign-in",
      cell: (a) => (a.lastSignInAt ? formatDateTime(a.lastSignInAt) : "Never"),
    },
    {
      key: "manage",
      header: "",
      cell: (a) =>
        a.userId === me.userId ? (
          <Link href={settingsHref(p, { tab: "profile" })} className="font-label text-label-md text-primary">
            My profile
          </Link>
        ) : (
          <Link
            href={settingsHref(p, { edit: a.userId })}
            scroll={false}
            className="font-label text-label-md text-primary"
          >
            Manage
          </Link>
        ),
    },
  ];
  return (
    <>
      <section className="flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-title text-title-lg text-ink">SAO accounts ({admins.length})</h2>
            <p className="font-body text-body-sm text-ink-2">
              Everyone here has the same rights. Keep at least 2, so a lost phone never locks the SAO out.
            </p>
          </div>
          <Button href={settingsHref(p, { edit: "new" })} icon="person_add">
            Add SAO account
          </Button>
        </header>
        <DataTable columns={columns} rows={admins} rowKey={(a) => a.userId} caption="SAO accounts" />
      </section>

      {p.edit === "new" && (
        <Drawer title="Add SAO account" closeHref={settingsHref(p, { edit: null })}>
          <ActionForm action={addAdmin}>
            <FormInput name="email" type="email" label="Email" autoComplete="off" required />
            <FormInput name="display_name" label="Full name" hint="Shown in the top bar and the audit log." required />
            <FormInput
              name="title"
              label="Title (optional)"
              hint="A label such as SAST Focal Person. It gives no extra rights."
            />
            <p className="font-body text-body-sm text-ink-2">
              LEAF makes a temporary password and shows it once. On first sign-in they set up an authenticator app and
              choose their own password ({ADMIN_PASSWORD_MIN}+ characters).
            </p>
            <SubmitButton icon="person_add" pendingText="Adding…">
              Add account
            </SubmitButton>
          </ActionForm>
        </Drawer>
      )}

      {p.edit && p.edit !== "new" && (
        <Drawer
          title={open?.displayName ?? "Not found"}
          subtitle={open?.email}
          closeHref={settingsHref(p, { edit: null })}
        >
          {!open ? (
            <p className="font-body text-body-md text-ink-2">This account no longer exists.</p>
          ) : open.userId === me.userId ? (
            <p className="font-body text-body-md text-ink-2">Change your own details on My profile.</p>
          ) : (
            <div className="flex flex-col gap-5">
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 font-body text-body-md sm:grid-cols-[140px_1fr] sm:gap-y-2">
                <dt className="font-label text-label-md text-ink-2">Title</dt>
                <dd className="text-ink">{open.title ?? "—"}</dd>
                <dt className="font-label text-label-md text-ink-2">2FA</dt>
                <dd className="text-ink">{open.twoFactor ? "Authenticator app set up" : "Not set up"}</dd>
                <dt className="font-label text-label-md text-ink-2">Added</dt>
                <dd className="text-ink">{formatDateTime(open.createdAt)}</dd>
                <dt className="font-label text-label-md text-ink-2">Last sign-in</dt>
                <dd className="text-ink">{open.lastSignInAt ? formatDateTime(open.lastSignInAt) : "Never"}</dd>
              </dl>
              <section className="flex flex-col gap-3 border-t border-line pt-5">
                <h3 className="font-title text-title-md text-ink">Lost password or phone</h3>
                <p className="font-body text-body-sm text-ink-2">
                  Gives them a new temporary password and removes their authenticator app. Next sign-in, they set both
                  up again.
                </p>
                <ActionForm action={resetAdmin} className="flex flex-col items-start gap-3">
                  <input type="hidden" name="id" value={open.userId} />
                  <SubmitButton
                    variant="secondary"
                    icon="lock_reset"
                    confirm={`Reset ${open.displayName}'s password and 2FA?`}
                    pendingText="Resetting…"
                  >
                    Reset password and 2FA
                  </SubmitButton>
                </ActionForm>
              </section>
              <section className="flex flex-col gap-3 border-t border-line pt-5">
                <h3 className="font-title text-title-md text-ink">Remove account</h3>
                <p className="font-body text-body-sm text-ink-2">
                  {admins.length <= 2
                    ? "LEAF keeps at least 2 SAO accounts. Add another before removing this one."
                    : "They can no longer sign in. What they did stays in the audit log."}
                </p>
                <ActionForm action={removeAdmin} className="flex flex-col items-start gap-3">
                  <input type="hidden" name="id" value={open.userId} />
                  <SubmitButton
                    variant="danger"
                    icon="delete"
                    disabled={admins.length <= 2}
                    confirm={`Remove ${open.displayName}'s SAO account? This can't be undone.`}
                    pendingText="Removing…"
                  >
                    Remove account
                  </SubmitButton>
                </ActionForm>
              </section>
            </div>
          )}
        </Drawer>
      )}
    </>
  );
}

function Profile({ me }: { me: Admin }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
        <h2 className="font-title text-title-lg text-ink">My profile</h2>
        <ActionForm action={saveProfile}>
          <FormInput name="display_name" label="Full name" defaultValue={me.displayName} required />
          <FormInput
            name="title"
            label="Title (optional)"
            defaultValue={me.title ?? ""}
            hint="A label only; every SAO has the same rights."
          />
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-ink">Email</span>
            <span className="font-mono text-mono-md text-ink-2">{me.email}</span>
            <span className="font-body text-body-sm text-ink-2">
              To use another email, ask another SAO to add a new account for it.
            </span>
          </div>
          <div>
            <SubmitButton pendingText="Saving…">Save</SubmitButton>
          </div>
        </ActionForm>
      </section>
      <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
        <h2 className="font-title text-title-lg text-ink">Change password</h2>
        <ActionForm action={changeOwnPassword}>
          <FormInput name="current" type="password" label="Current password" autoComplete="current-password" required />
          <FormInput
            name="password"
            type="password"
            label="New password"
            autoComplete="new-password"
            hint={`At least ${ADMIN_PASSWORD_MIN} characters. A short sentence is easy to remember.`}
            required
          />
          <FormInput name="confirm" type="password" label="Type it again" autoComplete="new-password" required />
          <div>
            <SubmitButton icon="key" pendingText="Saving…">
              Change password
            </SubmitButton>
          </div>
        </ActionForm>
        <p className="border-t border-line pt-4 font-body text-body-sm text-ink-2">
          2FA is required for every SAO. New phone? Ask another SAO to reset your password and 2FA on SAO accounts, then
          set it up again at sign-in.
        </p>
      </section>
    </div>
  );
}

async function StudentSignIn() {
  const method = await signInMethod();
  return (
    <section className="flex max-w-2xl flex-col gap-4 rounded-lg border border-line bg-surface p-6">
      <div>
        <h2 className="font-title text-title-lg text-ink">How students prove who they are</h2>
        <p className="font-body text-body-sm text-ink-2">
          Asked with the Student ID on first sign-in (activation) and on forgot password. After that, students use their
          own password.
        </p>
      </div>
      <ActionForm action={setSignInMethod}>
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Sign-in check</legend>
          <label className="flex items-start gap-3 rounded border border-line p-4 has-checked:border-primary">
            <input
              type="radio"
              name="method"
              value="birthdate"
              defaultChecked={method === "birthdate"}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <span className="flex flex-col gap-0.5">
              <span className="font-label text-label-lg text-ink">Birthdate (recommended)</span>
              <span className="font-body text-body-sm text-ink-2">
                Needs birthdates in the students import. LEAF keeps only a keyed hash, never the date.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded border border-line p-4 has-checked:border-primary">
            <input
              type="radio"
              name="method"
              value="last_name"
              defaultChecked={method === "last_name"}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <span className="flex flex-col gap-0.5">
              <span className="font-label text-label-lg text-ink">Last name</span>
              <span className="font-body text-body-sm text-ink-2">
                Only if MIS can&apos;t share birthdates. Weaker: classmates know each other&apos;s last names and
                Student IDs.
              </span>
            </span>
          </label>
        </fieldset>
        <div>
          <SubmitButton pendingText="Saving…">Save</SubmitButton>
        </div>
      </ActionForm>
    </section>
  );
}

async function AuditLog({ p }: { p: SettingsParams }) {
  const { entries, total } = await listAudit(p.area, p.page);
  const columns: Column<AuditEntry>[] = [
    {
      key: "at",
      header: "When",
      cell: (e) => <span className="font-mono text-mono-sm whitespace-nowrap">{formatDateTime(e.at)}</span>,
    },
    { key: "who", header: "Who", cell: (e) => e.who },
    {
      key: "what",
      header: "What",
      cell: (e) => (
        <span className="flex flex-col">
          <span className="text-ink">{e.what}</span>
          <span className="font-mono text-mono-sm text-ink-2">{e.action}</span>
        </span>
      ),
    },
    {
      key: "target",
      header: "On",
      cell: (e) => <span className="line-clamp-1 max-w-64 break-all">{e.target ?? "—"}</span>,
    },
    { key: "ip", header: "IP", cell: (e) => <span className="font-mono text-mono-sm">{e.ip ?? "—"}</span> },
  ];
  return (
    <section className="flex flex-col gap-4">
      <form
        method="get"
        action="/admin/settings"
        className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4"
      >
        <input type="hidden" name="tab" value="audit" />
        <Select name="area" label="Show" defaultValue={p.area ?? ""} className="w-full sm:w-72">
          <option value="">Everything</option>
          {AUDIT_AREAS.map((a) => (
            <option key={a.key} value={a.key}>
              {a.label}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="secondary" icon="filter_list">
          Apply
        </Button>
        <span className="ml-auto self-center font-body text-body-sm text-ink-2">
          Every SAO change is logged and can&apos;t be edited or deleted. Times in Philippine time.
        </span>
      </form>
      <DataTable
        columns={columns}
        rows={entries}
        rowKey={(e) => String(e.id)}
        caption="Audit log"
        empty="Nothing logged yet."
      />
      <Pager
        page={p.page}
        pageSize={AUDIT_PAGE}
        total={total}
        noun="entries"
        href={(page) => settingsHref(p, { page })}
      />
    </section>
  );
}
