import { ActionForm, FormInput, FormTextarea, RecordFields, SubmitButton } from "@/components/sao/ActionForm";
import { Badge } from "@/components/sao/Badge";
import { DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { formatDate, formatDateTime } from "@/lib/format";
import { type Receipt, studentReceipt } from "@/modules/receipts/server";
import { recordsHref } from "@/modules/records/params";
import {
  type StudentClass,
  type StudentItem,
  getStudent,
  listStudents,
  studentClasses,
} from "@/modules/records/queries";
import { deleteStudent, resetStudentSignIn, saveStudent, voidResponse } from "./actions";
import {
  CollegeField,
  type Ctx,
  DeleteSection,
  DrawerSection,
  EditLink,
  FilterBar,
  GoneDrawer,
  Paged,
  closeHref,
  drawerTarget,
} from "./parts";

export async function StudentsTab({ c }: { c: Ctx }) {
  const { rows, total } = await listStudents(c.p, c.semester);
  return (
    <>
      <FilterBar c={c} placeholder="Student ID or name" semester />
      <Paged c={c} total={total} noun="students">
        <DataTable<StudentItem>
          caption="Students"
          rows={rows}
          rowKey={(r) => String(r.id)}
          empty={c.p.q || c.p.college ? "No students match these filters." : "No students yet. Import them or add one."}
          columns={[
            {
              key: "id",
              header: "Student ID",
              cell: (r) => <span className="font-mono text-mono-md">{r.studentId}</span>,
            },
            { key: "name", header: "Name", cell: (r) => r.name },
            {
              key: "college",
              header: "College",
              cell: (r) => <span className="font-mono text-mono-sm">{r.college}</span>,
            },
            {
              key: "section",
              header: "Section this term",
              cell: (r) =>
                r.sections.length ? r.sections.join(", ") : <span className="text-ink-2">Irregular / none</span>,
            },
            {
              key: "signin",
              header: "Sign-in",
              cell: (r) =>
                r.claimedAt ? (
                  <Badge tone="success" dot>
                    Signed in
                  </Badge>
                ) : r.hasBirthdate ? (
                  <Badge>Not yet</Badge>
                ) : (
                  <Badge tone="warning">No birthdate</Badge>
                ),
            },
            {
              key: "edit",
              header: "",
              className: "w-14 text-right",
              cell: (r) => <EditLink c={c} edit={String(r.id)} label={`Edit ${r.studentId}`} />,
            },
          ]}
        />
      </Paged>
      <StudentDrawer c={c} />
    </>
  );
}

async function StudentDrawer({ c }: { c: Ctx }) {
  const target = drawerTarget(c.p.edit);
  if (target === null) return null;
  const [item, classes, receipt] =
    target === "new"
      ? [null, [], null]
      : await Promise.all([getStudent(target, c.semester), studentClasses(target), studentReceipt(target)]);
  if (target !== "new" && !item) return <GoneDrawer c={c} />;
  const back = recordsHref(c.p);
  const submitted = classes.flatMap((k) => k.forms).filter((f) => f.status === "submitted").length;

  return (
    <Drawer
      key={c.p.edit}
      title={item ? item.name : "Add student"}
      subtitle={
        item ? (
          <span>
            <span className="font-mono">{item.studentId}</span> · {item.college}
            {item.sections.length ? ` · ${item.sections.join(", ")}` : ""}
          </span>
        ) : (
          "Block-section students are best added by import, which also places them in their section."
        )
      }
      closeHref={closeHref(c.p)}
    >
      <ActionForm action={saveStudent}>
        <RecordFields id={item?.id} back={back} />
        {!item && <FormInput name="student_id" label="Student ID" mono inputMode="numeric" maxLength={7} required />}
        <FormInput name="last_name" label="Last name" defaultValue={item?.last_name} autoComplete="off" required />
        <FormInput name="first_name" label="First name" defaultValue={item?.first_name} autoComplete="off" required />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormInput
            name="middle_initial"
            label="Middle initial"
            defaultValue={item?.middle_initial ?? ""}
            maxLength={3}
          />
          <FormInput name="suffix" label="Suffix" defaultValue={item?.suffix ?? ""} maxLength={5} hint="JR, SR, III" />
        </div>
        <CollegeField c={c} value={item?.collegeId ?? c.p.college} />
        <FormInput
          name="birthdate"
          type="date"
          label={item ? "Correct birthdate" : "Birthdate"}
          autoComplete="off"
          hint={
            !item
              ? "Needed for the first sign-in. Stored only as a one-way hash."
              : item.hasBirthdate
                ? "On file (stored only as a one-way hash, so it can't be shown). Leave blank to keep it."
                : "Missing: the student can't sign in until it is added."
          }
        />
        <div>
          <SubmitButton icon="check">{item ? "Save changes" : "Add student"}</SubmitButton>
        </div>
      </ActionForm>

      {item && (
        <>
          <DrawerSection title="Sign-in">
            {item.claimedAt ? (
              <>
                <p className="font-body text-body-sm text-ink-2">
                  Signed in since {formatDateTime(item.claimedAt)}. If someone else took over this account, reset it:
                  every session ends and the student sets a new password with their Student ID and birthdate. Then void
                  any forms they didn&apos;t send.
                </p>
                <ActionForm action={resetStudentSignIn} className="flex flex-col items-start gap-3">
                  <RecordFields id={item.id} back={back} />
                  <SubmitButton
                    variant="secondary"
                    icon="lock_reset"
                    confirm="Reset this student's sign-in? They will be signed out everywhere."
                    pendingText="Resetting…"
                  >
                    Reset sign-in
                  </SubmitButton>
                </ActionForm>
              </>
            ) : (
              <p className="font-body text-body-sm text-ink-2">Not signed in yet.</p>
            )}
          </DrawerSection>

          <DrawerSection title="Completion receipt">
            <Completion receipt={receipt} />
          </DrawerSection>

          <DrawerSection title="Classes and forms">
            {classes.length === 0 ? (
              <p className="font-body text-body-sm text-ink-2">No classes in any term.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {classes.map((k) => (
                  <ClassForms key={k.enrolmentId} k={k} studentId={item.id} back={back} />
                ))}
              </ul>
            )}
          </DrawerSection>

          <DeleteSection
            action={deleteStudent}
            id={item.id}
            back={back}
            noun="student"
            blockedBy={
              submitted > 0
                ? `This student has submitted ${submitted} ${submitted === 1 ? "form" : "forms"}, so the record stays. Void a form instead if it shouldn't count.`
                : null
            }
          />
        </>
      )}
    </Drawer>
  );
}

/** Whether the student finished their latest evaluation, and the code their receipt shows (/admin/receipts). */
function Completion({ receipt }: { receipt: Receipt | null }) {
  if (!receipt) return <p className="font-body text-body-sm text-ink-2">No class in an evaluation that has started.</p>;
  if (!receipt.complete)
    return (
      <p className="font-body text-body-sm text-ink-2">
        {receipt.periodLabel}: {receipt.done} of {receipt.total} forms submitted, so no receipt yet.
      </p>
    );
  return (
    <div className="flex flex-col gap-1">
      <p className="font-body text-body-sm text-ink">
        {receipt.periodLabel}: all {receipt.total} {receipt.total === 1 ? "form" : "forms"} submitted.
      </p>
      {receipt.code ? (
        <p className="font-body text-body-sm text-ink-2">
          Receipt code <span className="font-mono text-mono-md text-ink">{receipt.code}</span>
        </p>
      ) : (
        <p className="font-body text-body-sm text-ink-2">Receipt codes are off: RECEIPT_SECRET is not set.</p>
      )}
    </div>
  );
}

/** One class with the status of each form. Scores and answers are never shown here. */
function ClassForms({ k, studentId, back }: { k: StudentClass; studentId: number; back: string }) {
  return (
    <li className="flex flex-col gap-2 rounded border border-line p-3">
      <div className="flex items-start justify-between gap-3">
        <span className="font-body text-body-md text-ink">{k.label}</span>
        <Badge>{k.source === "section" ? "Section" : "Class list"}</Badge>
      </div>
      {k.forms.length === 0 && <p className="font-body text-body-sm text-ink-2">No form started.</p>}
      {k.forms.map((f) => (
        <div key={f.id} className="flex flex-col gap-2">
          {f.voidedAt ? (
            <p className="font-body text-body-sm text-ink-2">
              <Badge tone="danger">Voided</Badge> {formatDate(f.voidedAt)}: {f.voidReason}
            </p>
          ) : f.status === "submitted" ? (
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-2 font-body text-body-sm text-ink-2">
                <Badge tone="success">Submitted</Badge>
                {f.submittedAt && formatDate(f.submittedAt)}
                <span className="ml-auto font-label text-label-md text-danger group-open:hidden">Void…</span>
              </summary>
              <ActionForm action={voidResponse} className="mt-3 flex flex-col gap-3">
                <RecordFields id={studentId} back={back} />
                <input type="hidden" name="response_id" value={f.id} />
                <FormTextarea
                  name="reason"
                  label="Reason for voiding"
                  hint="Required, and kept in the log. The student can then rate this class again."
                  maxLength={500}
                  required
                />
                <div>
                  <SubmitButton
                    variant="danger"
                    icon="gavel"
                    confirm="Void this form? It will stop counting."
                    pendingText="Voiding…"
                  >
                    Void form
                  </SubmitButton>
                </div>
              </ActionForm>
            </details>
          ) : (
            <p className="font-body text-body-sm text-ink-2">
              <Badge tone="primary">In progress</Badge>
            </p>
          )}
        </div>
      ))}
    </li>
  );
}
