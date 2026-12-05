import Link from "next/link";
import { ActionForm, FormInput, RecordFields, SubmitButton } from "@/components/sao/ActionForm";
import { DataTable } from "@/components/sao/DataTable";
import { Drawer } from "@/components/sao/Drawer";
import { recordsHref } from "@/modules/records/params";
import { type CollegeItem, getProgram, listColleges } from "@/modules/records/queries";
import { deleteCollege, deleteProgram, saveCollege, saveProgram } from "./actions";
import { CollegeField, type Ctx, DeleteSection, EditLink, GoneDrawer, closeHref, drawerTarget } from "./parts";

/** Colleges with their programs. Few rows, so no search or paging. */
export async function CollegesTab({ c }: { c: Ctx }) {
  const colleges = await listColleges();
  return (
    <>
      <DataTable<CollegeItem>
        caption="Colleges and programs"
        rows={colleges}
        rowKey={(r) => String(r.id)}
        empty="No colleges yet. Add one first: everything else belongs to a college."
        columns={[
          { key: "code", header: "Code", cell: (r) => <span className="font-mono text-mono-md">{r.code}</span> },
          { key: "name", header: "College", cell: (r) => r.name },
          {
            key: "programs",
            header: "Programs",
            cell: (r) =>
              r.programs.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {r.programs.map((pr) => (
                    <Link
                      key={pr.id}
                      href={recordsHref(c.p, { edit: `program:${pr.id}` })}
                      scroll={false}
                      title={pr.name}
                      className="rounded-full border border-line bg-surface-2 px-2 py-0.5 font-mono text-mono-sm text-ink hover:border-primary hover:text-primary"
                    >
                      {pr.code}
                    </Link>
                  ))}
                </span>
              ) : (
                <span className="text-ink-2">None yet</span>
              ),
          },
          { key: "instructors", header: "Instructors", numeric: true, cell: (r) => r.instructors.toLocaleString() },
          { key: "students", header: "Students", numeric: true, cell: (r) => r.students.toLocaleString() },
          {
            key: "edit",
            header: "",
            className: "w-14 text-right",
            cell: (r) => <EditLink c={c} edit={`college:${r.id}`} label={`Edit ${r.code}`} />,
          },
        ]}
      />
      <CollegeDrawer c={c} colleges={colleges} />
      <ProgramDrawer c={c} />
    </>
  );
}

function CollegeDrawer({ c, colleges }: { c: Ctx; colleges: CollegeItem[] }) {
  const target = drawerTarget(c.p.edit, "college:");
  if (target === null) return null;
  const item = target === "new" ? null : (colleges.find((x) => x.id === target) ?? null);
  if (target !== "new" && !item) return <GoneDrawer c={c} />;
  const back = recordsHref(c.p);
  const uses = item
    ? [
        item.programs.length && `${item.programs.length} programs`,
        item.instructors && `${item.instructors} instructors`,
        item.students && `${item.students} students`,
      ].filter(Boolean)
    : [];
  return (
    <Drawer key={c.p.edit} title={item ? item.name : "Add college"} subtitle={item?.code} closeHref={closeHref(c.p)}>
      <ActionForm action={saveCollege}>
        <RecordFields id={item?.id} back={back} />
        <FormInput
          name="code"
          label="Code"
          defaultValue={item?.code}
          mono
          maxLength={10}
          hint="2-10 letters, e.g. COT"
          required
        />
        <FormInput name="name" label="Name" defaultValue={item?.name} hint="e.g. College of Technology" required />
        <div>
          <SubmitButton icon="check">{item ? "Save changes" : "Add college"}</SubmitButton>
        </div>
      </ActionForm>
      {item && (
        <DeleteSection
          action={deleteCollege}
          id={item.id}
          back={back}
          noun="college"
          blockedBy={uses.length ? `This college still has ${uses.join(", ")}, so it can't be deleted.` : null}
        />
      )}
    </Drawer>
  );
}

async function ProgramDrawer({ c }: { c: Ctx }) {
  const target = drawerTarget(c.p.edit, "program:");
  if (target === null) return null;
  const item = target === "new" ? null : await getProgram(target);
  if (target !== "new" && !item) return <GoneDrawer c={c} />;
  const back = recordsHref(c.p);
  return (
    <Drawer
      key={c.p.edit}
      title={item ? item.code : "Add program"}
      subtitle={item ? item.name : "Sections like BSIT 3A need their program here first."}
      closeHref={closeHref(c.p)}
    >
      <ActionForm action={saveProgram}>
        <RecordFields id={item?.id} back={back} />
        <CollegeField c={c} value={item?.collegeId ?? c.p.college} />
        <FormInput
          name="code"
          label="Code"
          defaultValue={item?.code}
          mono
          maxLength={20}
          hint="As used in section names, e.g. BSIT or BIT-ELX"
          required
        />
        <FormInput
          name="name"
          label="Name"
          defaultValue={item?.name}
          hint="e.g. Bachelor of Science in Information Technology"
          required
        />
        <div>
          <SubmitButton icon="check">{item ? "Save changes" : "Add program"}</SubmitButton>
        </div>
      </ActionForm>
      {item && (
        <DeleteSection
          action={deleteProgram}
          id={item.id}
          back={back}
          noun="program"
          blockedBy={item.sections > 0 ? `${item.sections} sections use this program, so it can't be deleted.` : null}
        />
      )}
    </Drawer>
  );
}
