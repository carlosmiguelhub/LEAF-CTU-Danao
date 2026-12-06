import Link from "next/link";
import { ActionForm, type FormAction, FormSelect, RecordFields, SubmitButton } from "@/components/sao/ActionForm";
import { Button } from "@/components/sao/Button";
import { Drawer } from "@/components/sao/Drawer";
import { Input } from "@/components/sao/Input";
import { Pager } from "@/components/sao/Pager";
import { Select } from "@/components/sao/Select";
import { Icon } from "@/components/ui/Icon";
import { PAGE_SIZE } from "@/modules/records/forms";
import { type RecordsParams, recordsHref } from "@/modules/records/params";
export { drawerTarget } from "@/modules/records/params";
import type { Option } from "@/modules/records/queries";

/** What every Records tab gets from the page. */
export type Ctx = {
  p: RecordsParams;
  colleges: (Option & { code: string })[];
  semesters: { id: number; label: string; isCurrent: boolean }[];
  /** The term the students and classes tabs show: ?semester=, else the current one. */
  semester: number | null;
};

export const closeHref = (p: RecordsParams) => recordsHref(p, { edit: null });

/** Search, college and term filters. A plain GET form: the result is a shareable URL. */
export function FilterBar({
  c,
  placeholder,
  college = true,
  semester = false,
}: {
  c: Ctx;
  placeholder: string;
  college?: boolean;
  semester?: boolean;
}) {
  return (
    <form
      action="/admin/records"
      method="get"
      role="search"
      className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4"
    >
      <input type="hidden" name="tab" value={c.p.tab} />
      <Input
        name="q"
        label="Search"
        icon="search"
        defaultValue={c.p.q}
        placeholder={placeholder}
        maxLength={60}
        className="flex-1 max-sm:basis-full sm:min-w-64"
      />
      {college && (
        <Select name="college" label="College" defaultValue={c.p.college ?? ""} className="w-full sm:w-56">
          <option value="">All colleges</option>
          {c.colleges.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </Select>
      )}
      {semester && (
        <Select name="semester" label="Term" defaultValue={c.semester ?? ""} className="w-full sm:w-64">
          {c.semesters.length === 0 && <option value="">No terms yet</option>}
          {c.semesters.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
              {s.isCurrent ? " (current)" : ""}
            </option>
          ))}
        </Select>
      )}
      <Button type="submit" variant="secondary" icon="filter_list">
        Apply
      </Button>
    </form>
  );
}

/** Table + "Showing 1–25 of N" pager. */
export function Paged({
  c,
  total,
  noun,
  children,
}: {
  c: Ctx;
  total: number;
  noun: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {children}
      <Pager
        page={c.p.page}
        pageSize={PAGE_SIZE}
        total={total}
        noun={noun}
        href={(page) => recordsHref(c.p, { page })}
      />
    </div>
  );
}

/** Pencil link in a table row that opens the record's drawer. */
export function EditLink({ c, edit, label }: { c: Ctx; edit: string; label: string }) {
  return (
    <Link
      href={recordsHref(c.p, { edit })}
      scroll={false}
      aria-label={label}
      title={label}
      className="inline-flex rounded p-1.5 text-ink-2 hover:bg-surface-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      <Icon name="edit" className="text-[18px]" />
    </Link>
  );
}

/** College select for record forms. */
export function CollegeField({ c, value }: { c: Ctx; value?: number | null }) {
  return (
    <FormSelect name="college_id" label="College" defaultValue={value ?? ""} required>
      <option value="" disabled>
        Choose a college
      </option>
      {c.colleges.map((o) => (
        <option key={o.id} value={o.id}>
          {o.label}
        </option>
      ))}
    </FormSelect>
  );
}

/** A titled block inside a drawer. */
export function DrawerSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-5">
      <h3 className="font-title text-title-md text-ink">{title}</h3>
      {children}
    </section>
  );
}

/** Delete at the bottom of a drawer. When the database would refuse anyway, the button is off and says why. */
export function DeleteSection({
  action,
  id,
  back,
  noun,
  blockedBy,
}: {
  action: FormAction;
  id: number;
  back: string;
  noun: string;
  /** Why it can't be deleted, or null when it can. */
  blockedBy: string | null;
}) {
  return (
    <DrawerSection title={`Delete ${noun}`}>
      <p className="font-body text-body-sm text-ink-2">
        {blockedBy ?? `Nothing uses this ${noun}. Deleting it is logged and can't be undone.`}
      </p>
      <ActionForm action={action} className="flex flex-col items-start gap-3">
        <RecordFields id={id} back={back} />
        <SubmitButton
          variant="danger"
          icon="delete"
          disabled={blockedBy !== null}
          confirm={`Delete this ${noun}? This can't be undone.`}
          pendingText="Deleting…"
        >
          Delete {noun}
        </SubmitButton>
      </ActionForm>
    </DrawerSection>
  );
}

/** The drawer for an id that no longer exists (deleted in another tab, or a stale link). */
export function GoneDrawer({ c }: { c: Ctx }) {
  return (
    <Drawer title="Not found" closeHref={closeHref(c.p)}>
      <p className="font-body text-body-md text-ink-2">This record no longer exists. It may have been deleted.</p>
    </Drawer>
  );
}

/** Label/value rows for read-only facts in a drawer. */
export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-[140px_1fr] sm:gap-y-2">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-label text-label-md text-ink-2">{k}</dt>
          <dd className="font-body text-body-md text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
