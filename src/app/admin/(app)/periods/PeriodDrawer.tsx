import {
  ActionForm,
  FormCheckboxes,
  FormInput,
  FormSelect,
  RecordFields,
  SubmitButton,
} from "@/components/sao/ActionForm";
import { Badge } from "@/components/sao/Badge";
import { Drawer } from "@/components/sao/Drawer";
import { Notice } from "@/components/sao/Notice";
import { formatDateTime } from "@/lib/format";
import { TERMS, manilaDay, schoolYearOf } from "@/modules/periods/forms";
import type { PeriodItem } from "@/modules/periods/queries";
import type { Option } from "@/modules/records/queries";
import { DrawerSection, Facts } from "../records/parts";
import { cancelPeriod, closePeriod, createPeriod, openPeriod, updatePeriod } from "./actions";
import { STATUS } from "./status";

const CLOSE = "/admin/periods";
const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

/** Create a period, or review / edit / open / close / cancel one. Lives at ?edit=new or ?edit=<id>. */
export function PeriodDrawer({
  period,
  isNew,
  colleges,
  defaultYear,
  openPeriod: otherOpen,
}: {
  period: PeriodItem | null;
  isNew: boolean;
  colleges: Option[];
  defaultYear?: string;
  /** The label of another period that is open right now, if any. */
  openPeriod: string | null;
}) {
  const options = colleges.map((c) => ({ value: c.id, label: c.label }));

  if (isNew) {
    return (
      <Drawer
        title="Create evaluation period"
        subtitle="It starts as a draft. Nothing reaches students until you open it."
        closeHref={CLOSE}
      >
        <ActionForm action={createPeriod}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormSelect name="term" label="Semester" defaultValue="1st">
              {TERMS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </FormSelect>
            <FormInput
              name="academic_year"
              label="School year"
              mono
              defaultValue={defaultYear ?? schoolYearOf(new Date())}
              placeholder="2026-2027"
              maxLength={9}
              required
            />
          </div>
          <FormCheckboxes
            name="colleges"
            label="Colleges"
            hint="Every class of these colleges' sections in the semester will be rated."
            options={options}
            checked={colleges.map((c) => c.id)}
          />
          <DateFields />
          <div>
            <SubmitButton icon="check">Save draft</SubmitButton>
          </div>
        </ActionForm>
      </Drawer>
    );
  }

  if (!period) {
    return (
      <Drawer title="Not found" closeHref={CLOSE}>
        <p className="font-body text-body-md text-ink-2">This period no longer exists.</p>
      </Drawer>
    );
  }

  const p = period;
  const editable = p.status === "draft" || p.status === "open";
  return (
    <Drawer
      title={p.label}
      subtitle={
        <span className="flex items-center gap-2">
          <Badge tone={STATUS[p.status].tone} dot={p.status === "open"}>
            {STATUS[p.status].label}
          </Badge>
          {p.colleges.map((c) => c.code).join(", ")}
        </span>
      }
      closeHref={CLOSE}
    >
      <Facts
        rows={[
          [p.status === "draft" ? "Would be rated" : "Classes", plural(p.classes, "class", "classes")],
          ...(p.status === "open" || p.status === "closed"
            ? ([["Forms submitted", p.submitted.toLocaleString()]] as [string, React.ReactNode][])
            : []),
          ...(p.status === "open"
            ? ([["Students with forms left", p.studentsLeft.toLocaleString()]] as [string, React.ReactNode][])
            : []),
          ...(p.openedAt ? ([["Opened", formatDateTime(p.openedAt)]] as [string, React.ReactNode][]) : []),
          ...(p.closedAt ? ([["Closed", formatDateTime(p.closedAt)]] as [string, React.ReactNode][]) : []),
          ...(p.cancelledAt ? ([["Cancelled", formatDateTime(p.cancelledAt)]] as [string, React.ReactNode][]) : []),
        ]}
      />

      {p.status === "closed" && (
        <p className="font-body text-body-sm text-ink-2">
          Closed periods can&apos;t change. Each class&apos;s instructor, rank, college, course code and section were
          frozen for the reports when it closed.
        </p>
      )}

      {editable && (
        <DrawerSection title={p.status === "draft" ? "Colleges and dates" : "Closing date"}>
          <ActionForm action={updatePeriod}>
            <RecordFields id={p.id} back={CLOSE} />
            {p.status === "draft" ? (
              <FormCheckboxes
                name="colleges"
                label="Colleges"
                options={options}
                checked={p.colleges.map((c) => c.id)}
              />
            ) : (
              // Colleges are fixed once open; send them along so the form stays valid.
              p.colleges.map((c) => <input key={c.id} type="hidden" name="colleges" value={c.id} />)
            )}
            <DateFields opens={p.opensAt} closes={p.closesAt} startFixed={p.status === "open"} />
            <div>
              <SubmitButton icon="check" variant="secondary">
                Save
              </SubmitButton>
            </div>
          </ActionForm>
        </DrawerSection>
      )}

      {p.status === "draft" && (
        <DrawerSection title="Open to students">
          {otherOpen ? (
            <Notice tone="warning">{otherOpen} is open. Only one period can be open at a time: close it first.</Notice>
          ) : p.classes === 0 ? (
            <Notice tone="warning">
              No classes in these colleges this semester. Import the classes first, or choose other colleges.
            </Notice>
          ) : (
            <p className="font-body text-body-sm text-ink-2">
              Opening freezes these {plural(p.classes, "class", "classes")}: later changes in Records won&apos;t add or
              drop anyone. Students can rate {p.opensAt ? `from ${formatDateTime(p.opensAt)}` : "right away"}.
            </p>
          )}
          <ActionForm action={openPeriod} className="flex flex-col items-start gap-3">
            <RecordFields id={p.id} back={CLOSE} />
            <SubmitButton
              icon="send"
              disabled={!!otherOpen || p.classes === 0}
              confirm={`Open ${p.label} for ${plural(p.classes, "class", "classes")}?`}
              pendingText="Opening…"
            >
              Open period
            </SubmitButton>
          </ActionForm>
        </DrawerSection>
      )}

      {p.status === "open" && (
        <DrawerSection title="Close period">
          <p className="font-body text-body-sm text-ink-2">
            {p.studentsLeft > 0
              ? `${plural(p.studentsLeft, "student still has", "students still have")} forms left. `
              : "Every student is done. "}
            Closing stops all answers and makes the results final.
            {p.closesAt && ` It closes by itself at ${formatDateTime(p.closesAt)}.`}
          </p>
          <ActionForm action={closePeriod} className="flex flex-col items-start gap-3">
            <RecordFields id={p.id} back={CLOSE} />
            <SubmitButton
              variant="danger"
              icon="lock"
              confirm={
                p.studentsLeft > 0
                  ? `${plural(p.studentsLeft, "student still has", "students still have")} forms left. Close anyway? This can't be undone.`
                  : "Close this period? This can't be undone."
              }
              pendingText="Closing…"
            >
              Close period
            </SubmitButton>
          </ActionForm>
        </DrawerSection>
      )}

      {editable && (
        <DrawerSection title={p.status === "draft" ? "Delete draft" : "Cancel period"}>
          <p className="font-body text-body-sm text-ink-2">
            {p.submitted > 0
              ? "Forms were already submitted, so this period can only be closed, not cancelled."
              : p.status === "draft"
                ? "Cancels the draft. You can create a new period for this semester afterwards."
                : "For a period opened by mistake: started forms are discarded and the classes are freed for a new period."}
          </p>
          <ActionForm action={cancelPeriod} className="flex flex-col items-start gap-3">
            <RecordFields id={p.id} back={CLOSE} />
            <SubmitButton
              variant="danger"
              icon="delete"
              disabled={p.submitted > 0}
              confirm={
                p.status === "draft" ? "Cancel this draft?" : "Cancel this open period? Started forms are discarded."
              }
              pendingText="Cancelling…"
            >
              {p.status === "draft" ? "Cancel draft" : "Cancel period"}
            </SubmitButton>
          </ActionForm>
        </DrawerSection>
      )}
    </Drawer>
  );
}

/** Start and end days (Asia/Manila). Both optional: no start = when opened, no end = until closed by hand. */
function DateFields({
  opens,
  closes,
  startFixed,
}: {
  opens?: string | null;
  closes?: string | null;
  startFixed?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormInput
        name="opens"
        type="date"
        label="Start date"
        defaultValue={manilaDay(opens ?? null)}
        disabled={startFixed}
        hint={startFixed ? "Already started." : "Optional. Blank: when you open it."}
      />
      <FormInput
        name="closes"
        type="date"
        label="End date"
        defaultValue={manilaDay(closes ?? null)}
        hint="Optional. Closes by itself at 11:59 PM."
      />
    </div>
  );
}
