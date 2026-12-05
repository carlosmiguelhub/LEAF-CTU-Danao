import { ActionForm, FormInput, FormSelect, RecordFields, SubmitButton } from "@/components/sao/ActionForm";
import { Badge } from "@/components/sao/Badge";
import { DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { Notice } from "@/components/sao/Notice";
import { recordsHref } from "@/modules/records/params";
import { type ClassItem, classChoices, getClass, listClasses } from "@/modules/records/queries";
import { createClass, deleteClass } from "./actions";
import {
  type Ctx,
  DeleteSection,
  EditLink,
  Facts,
  FilterBar,
  GoneDrawer,
  Paged,
  closeHref,
  drawerTarget,
} from "./parts";

export async function ClassesTab({ c }: { c: Ctx }) {
  if (c.semester === null) {
    return <Notice tone="info">There are no terms yet. Classes belong to a term: add one in Settings first.</Notice>;
  }
  const { rows, total } = await listClasses(c.p, c.semester);
  return (
    <>
      <FilterBar c={c} placeholder="Section, e.g. BSIT 3A" semester />
      <Paged c={c} total={total} noun="classes">
        <DataTable<ClassItem>
          caption="Classes"
          rows={rows}
          rowKey={(r) => String(r.id)}
          empty={
            c.p.q || c.p.college
              ? "No classes match these filters."
              : "No classes in this term yet. Import them or add one."
          }
          columns={[
            { key: "section", header: "Section", cell: (r) => r.section },
            {
              key: "subject",
              header: "Subject",
              cell: (r) => (
                <span className="flex flex-col">
                  <span className="font-mono text-mono-md">{r.courseCode}</span>
                  <span className="font-body text-body-sm text-ink-2">{r.title}</span>
                </span>
              ),
            },
            { key: "instructor", header: "Instructor", cell: (r) => r.instructor },
            { key: "students", header: "Students", numeric: true, cell: (r) => r.students },
            {
              key: "period",
              header: "Rated",
              cell: (r) =>
                r.inPeriod ? <Badge tone="primary">In a period</Badge> : <span className="text-ink-2">—</span>,
            },
            {
              key: "edit",
              header: "",
              className: "w-14 text-right",
              cell: (r) => <EditLink c={c} edit={String(r.id)} label={`Open ${r.courseCode} ${r.section}`} />,
            },
          ]}
        />
      </Paged>
      <ClassDrawer c={c} semester={c.semester} />
    </>
  );
}

async function ClassDrawer({ c, semester }: { c: Ctx; semester: number }) {
  const target = drawerTarget(c.p.edit);
  if (target === null) return null;
  const back = recordsHref(c.p);

  if (target === "new") {
    const choices = await classChoices();
    return (
      <Drawer
        key={c.p.edit}
        title="Add class"
        subtitle="One instructor teaching one subject to one section. Its block students are enrolled automatically."
        closeHref={closeHref(c.p)}
      >
        <ActionForm action={createClass}>
          <RecordFields back={back} />
          <FormSelect name="semester_id" label="Term" defaultValue={semester} required>
            {c.semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </FormSelect>
          <FormInput name="section" label="Section" hint="e.g. BSIT 3A, or BSIT 3A Night" autoComplete="off" required />
          <FormSelect name="subject_id" label="Subject" defaultValue="" required>
            <option value="" disabled>
              Choose a subject
            </option>
            {choices.subjects.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </FormSelect>
          <FormSelect name="instructor_id" label="Instructor" defaultValue="" required>
            <option value="" disabled>
              Choose an instructor
            </option>
            {choices.instructors.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </FormSelect>
          <div>
            <SubmitButton icon="add">Add class</SubmitButton>
          </div>
        </ActionForm>
      </Drawer>
    );
  }

  const item = await getClass(target);
  if (!item) return <GoneDrawer c={c} />;
  return (
    <Drawer
      key={c.p.edit}
      title={`${item.courseCode} · ${item.section}`}
      subtitle={item.title}
      closeHref={closeHref(c.p)}
    >
      <Facts
        rows={[
          ["Instructor", item.instructor],
          ["Students", item.students],
          ["Rated", item.inPeriod ? "In an evaluation period" : "Not yet"],
        ]}
      />
      <p className="font-body text-body-sm text-ink-2">
        To change the instructor, subject or section, delete this class and add the right one (only before it is rated).
      </p>
      <DeleteSection
        action={deleteClass}
        id={item.id}
        back={back}
        noun="class"
        blockedBy={item.inPeriod ? "This class is in an evaluation period, so it stays for the results." : null}
      />
    </Drawer>
  );
}
