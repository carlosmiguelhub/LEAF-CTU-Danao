import { ActionForm, FormInput, RecordFields, SubmitButton } from "@/components/sao/ActionForm";
import { DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { recordsHref } from "@/modules/records/params";
import { type SubjectItem, getSubject, listSubjects } from "@/modules/records/queries";
import { deleteSubject, saveSubject } from "./actions";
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

export async function SubjectsTab({ c }: { c: Ctx }) {
  const { rows, total } = await listSubjects(c.p);
  return (
    <>
      <FilterBar c={c} placeholder="Course code or title" />
      <Paged c={c} total={total} noun="subjects">
        <DataTable<SubjectItem>
          caption="Subjects"
          rows={rows}
          rowKey={(r) => String(r.id)}
          empty={c.p.q || c.p.college ? "No subjects match these filters." : "No subjects yet. Import them or add one."}
          columns={[
            {
              key: "code",
              header: "Course code",
              cell: (r) => <span className="font-mono text-mono-md">{r.courseCode}</span>,
            },
            { key: "title", header: "Descriptive title", cell: (r) => r.title },
            {
              key: "college",
              header: "College",
              cell: (r) => <span className="font-mono text-mono-sm">{r.college}</span>,
            },
            {
              key: "units",
              header: "Units",
              numeric: true,
              cell: (r) => (r.units === null ? "—" : r.units.toFixed(1)),
            },
            { key: "classes", header: "Classes", numeric: true, cell: (r) => r.classes },
            {
              key: "edit",
              header: "",
              className: "w-14 text-right",
              cell: (r) => <EditLink c={c} edit={String(r.id)} label={`Edit ${r.courseCode}`} />,
            },
          ]}
        />
      </Paged>
      <SubjectDrawer c={c} />
    </>
  );
}

async function SubjectDrawer({ c }: { c: Ctx }) {
  const target = drawerTarget(c.p.edit);
  if (target === null) return null;
  const item = target === "new" ? null : await getSubject(target);
  if (target !== "new" && !item) return <GoneDrawer c={c} />;
  const back = recordsHref(c.p);
  return (
    <Drawer
      key={c.p.edit}
      title={item ? item.courseCode : "Add subject"}
      subtitle={item ? item.title : "Same checks as an import."}
      closeHref={closeHref(c.p)}
    >
      <ActionForm action={saveSubject}>
        <RecordFields id={item?.id} back={back} />
        <CollegeField c={c} value={item?.collegeId ?? c.p.college} />
        <FormInput
          name="course_code"
          label="Course code"
          defaultValue={item?.courseCode}
          mono
          hint="e.g. IT 314"
          required
        />
        <FormInput name="title" label="Descriptive title" defaultValue={item?.title} required />
        <FormInput
          name="units"
          label="Units"
          defaultValue={item?.units ?? ""}
          mono
          inputMode="decimal"
          className="w-full sm:w-32"
        />
        <div>
          <SubmitButton icon="check">{item ? "Save changes" : "Add subject"}</SubmitButton>
        </div>
      </ActionForm>
      {item && (
        <DeleteSection
          action={deleteSubject}
          id={item.id}
          back={back}
          noun="subject"
          blockedBy={
            item.classes > 0
              ? `${item.classes} ${item.classes === 1 ? "class uses" : "classes use"} this subject, so it can't be deleted.`
              : null
          }
        />
      )}
    </Drawer>
  );
}
