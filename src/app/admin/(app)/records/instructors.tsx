import { ActionForm, FormInput, RecordFields, SubmitButton } from "@/components/sao/ActionForm";
import { DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { recordsHref } from "@/modules/records/params";
import { type InstructorItem, getInstructor, listInstructors } from "@/modules/records/queries";
import { deleteInstructor, saveInstructor } from "./actions";
import {
  CollegeField,
  type Ctx,
  DeleteSection,
  EditLink,
  FilterBar,
  GoneDrawer,
  Paged,
  closeHref,
  drawerTarget,
} from "./parts";

export async function InstructorsTab({ c }: { c: Ctx }) {
  const { rows, total } = await listInstructors(c.p);
  return (
    <>
      <FilterBar c={c} placeholder="Last or first name" />
      <Paged c={c} total={total} noun="instructors">
        <DataTable<InstructorItem>
          caption="Instructors"
          rows={rows}
          rowKey={(r) => String(r.id)}
          empty={
            c.p.q || c.p.college ? "No instructors match these filters." : "No instructors yet. Import them or add one."
          }
          columns={[
            { key: "name", header: "Name", cell: (r) => r.name },
            {
              key: "college",
              header: "College",
              cell: (r) => <span className="font-mono text-mono-sm">{r.college}</span>,
            },
            { key: "rank", header: "Academic rank", cell: (r) => r.rank ?? <span className="text-ink-2">—</span> },
            { key: "classes", header: "Classes", numeric: true, cell: (r) => r.classes },
            {
              key: "edit",
              header: "",
              className: "w-14 text-right",
              cell: (r) => <EditLink c={c} edit={String(r.id)} label={`Edit ${r.name}`} />,
            },
          ]}
        />
      </Paged>
      <InstructorDrawer c={c} />
    </>
  );
}

async function InstructorDrawer({ c }: { c: Ctx }) {
  const target = drawerTarget(c.p.edit);
  if (target === null) return null;
  const item = target === "new" ? null : await getInstructor(target);
  if (target !== "new" && !item) return <GoneDrawer c={c} />;
  const back = recordsHref(c.p);
  return (
    <Drawer
      key={c.p.edit}
      title={item ? item.name : "Add instructor"}
      subtitle={
        item
          ? `${item.college} · ${item.classes} ${item.classes === 1 ? "class" : "classes"}`
          : "Same checks as an import."
      }
      closeHref={closeHref(c.p)}
    >
      <ActionForm action={saveInstructor}>
        <RecordFields id={item?.id} back={back} />
        <CollegeField c={c} value={item?.collegeId ?? c.p.college} />
        <FormInput name="last_name" label="Last name" defaultValue={item?.last_name} autoComplete="off" required />
        <FormInput name="first_name" label="First name" defaultValue={item?.first_name} autoComplete="off" required />
        <FormInput
          name="middle_initial"
          label="Middle initial"
          defaultValue={item?.middle_initial ?? ""}
          maxLength={3}
        />
        <FormInput
          name="academic_rank"
          label="Academic rank"
          defaultValue={item?.rank ?? ""}
          hint="As it should appear on reports, e.g. INSTRUCTOR I."
        />
        <div>
          <SubmitButton icon="check">{item ? "Save changes" : "Add instructor"}</SubmitButton>
        </div>
      </ActionForm>
      {item && (
        <DeleteSection
          action={deleteInstructor}
          id={item.id}
          back={back}
          noun="instructor"
          blockedBy={
            item.classes > 0
              ? `This instructor has ${item.classes} ${item.classes === 1 ? "class" : "classes"}, so they can't be deleted. Delete the classes first (only possible before they are rated).`
              : null
          }
        />
      )}
    </Drawer>
  );
}
