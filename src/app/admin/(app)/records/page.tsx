import type { Metadata } from "next";
import { Button } from "@/components/sao/Button";
import { PillTabs } from "@/components/sao/Pager";
import { requireAdmin } from "@/lib/auth/admin";
import { listSemesters } from "@/modules/periods/semesters";
import { type RecordsParams, TABS, readParams, recordsHref } from "@/modules/records/params";
import { collegeOptions } from "@/modules/records/queries";
import { AdminTopBar } from "../AdminTopBar";
import { ClassesTab } from "./classes";
import { CollegesTab } from "./colleges";
import { InstructorsTab } from "./instructors";
import type { Ctx } from "./parts";
import { StudentsTab } from "./students";
import { SubjectsTab } from "./subjects";

export const metadata: Metadata = { title: "Records" };

const ADD: Record<RecordsParams["tab"], { label: string; edit: string }> = {
  instructors: { label: "Add instructor", edit: "new" },
  students: { label: "Add student", edit: "new" },
  subjects: { label: "Add subject", edit: "new" },
  colleges: { label: "Add college", edit: "college:new" },
  classes: { label: "Add class", edit: "new" },
};

export default async function RecordsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const p = readParams(await searchParams);
  const [colleges, semesters] = await Promise.all([collegeOptions(), listSemesters()]);
  const semester =
    (p.semester && semesters.some((s) => s.id === p.semester) ? p.semester : null) ??
    semesters.find((s) => s.isCurrent)?.id ??
    semesters[0]?.id ??
    null;
  const c: Ctx = { p, colleges, semesters, semester };
  const add = ADD[p.tab];

  return (
    <>
      <AdminTopBar
        title="Records"
        subtitle="Instructors, students, subjects, colleges and classes. Every change is logged."
        actions={
          <div className="flex items-center gap-2">
            {p.tab === "colleges" && (
              <Button variant="secondary" icon="add" href={recordsHref(p, { edit: "program:new" })}>
                Add program
              </Button>
            )}
            {!(p.tab === "classes" && semester === null) && (
              <Button icon="add" href={recordsHref(p, { edit: add.edit })}>
                {add.label}
              </Button>
            )}
          </div>
        }
      />
      <main className="flex w-full max-w-[1200px] min-w-0 flex-col gap-5 p-4 sm:p-6 lg:p-8">
        <PillTabs
          tabs={TABS.map((t) => ({ key: t.key, label: t.label, href: recordsHref(p, { tab: t.key }) }))}
          current={p.tab}
        />
        {p.tab === "instructors" && <InstructorsTab c={c} />}
        {p.tab === "students" && <StudentsTab c={c} />}
        {p.tab === "subjects" && <SubjectsTab c={c} />}
        {p.tab === "colleges" && <CollegesTab c={c} />}
        {p.tab === "classes" && <ClassesTab c={c} />}
      </main>
    </>
  );
}
