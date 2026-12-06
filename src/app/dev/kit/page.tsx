import { notFound } from "next/navigation";
import { AppBar, AppBarIconButton } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { Card } from "@/components/student/Card";
import { PillButton } from "@/components/student/PillButton";
import { ProgressBar } from "@/components/student/ProgressBar";
import { StatusChip } from "@/components/student/StatusChip";
import { TextField } from "@/components/student/TextField";
import { Badge, VdBadge } from "@/components/sao/Badge";
import { Button } from "@/components/sao/Button";
import { CodeInput } from "@/components/sao/CodeInput";
import { DataTable } from "@/components/sao/DataTable";
import { Input } from "@/components/sao/Input";
import { Notice } from "@/components/sao/Notice";
import { PasswordInput } from "@/components/sao/PasswordInput";
import { Sidebar } from "@/components/sao/Sidebar";
import { StatCard } from "@/components/sao/StatCard";
import { TopBar } from "@/components/sao/TopBar";
import { ThemeSwitch } from "@/components/ui/ThemeSwitch";

export const metadata = { title: "Component kit" };

type Row = {
  id: string;
  name: string;
  m: string;
  p: string;
  s: string;
  overall: string;
  vd: "O" | "VS" | "S" | "F" | "U";
};
const SAMPLE: Row[] = [
  { id: "1", name: "SAMPLE, INSTRUCTOR A.", m: "4.84", p: "4.30", s: "3.33", overall: "4.16", vd: "VS" },
  { id: "2", name: "SAMPLE, INSTRUCTOR B.", m: "4.90", p: "4.88", s: "4.75", overall: "4.85", vd: "O" },
  { id: "3", name: "SAMPLE, INSTRUCTOR C.", m: "3.10", p: "2.95", s: "3.20", overall: "3.09", vd: "S" },
  { id: "4", name: "SAMPLE, INSTRUCTOR D.", m: "2.20", p: "2.10", s: "2.40", overall: "2.24", vd: "F" },
  { id: "5", name: "SAMPLE, INSTRUCTOR E.", m: "1.50", p: "1.70", s: "1.60", overall: "1.60", vd: "U" },
];
const flagged = (r: Row) => r.vd === "S" || r.vd === "F" || r.vd === "U";

/** Every shared component on both themes. Dev only. */
export default function KitPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="flex flex-col">
      {/* ---------- Student (Material 3) ---------- */}
      <section className="theme-student bg-surface-container-high px-6 py-10 font-body text-on-surface">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-headline text-headline-sm">Student kit · Material 3</h1>
          <div className="w-72">
            <ThemeSwitch side="student" />
          </div>
        </div>
        <div className="flex flex-wrap items-start gap-10">
          {/* transform makes the fixed BottomNav sit inside this phone frame */}
          <div className="relative h-[760px] w-[390px] [transform:translateZ(0)] overflow-y-auto bg-surface shadow-sm">
            <AppBar
              actions={
                <>
                  <AppBarIconButton icon="notifications" label="Notifications" dot />
                  <AppBarIconButton icon="help" label="Help" />
                </>
              }
            />
            <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg pb-28">
              <div>
                <h2 className="font-headline text-headline-sm">My Forms</h2>
                <p className="text-body-md text-on-surface-variant">Hello, Sample Student</p>
              </div>
              <Card as="section">
                <span className="font-label text-label-md text-on-surface-variant">Forms done</span>
                <div className="flex items-baseline gap-gutter-xs">
                  <span className="font-headline text-headline-md tabular-nums">3</span>
                  <span className="text-body-sm text-on-surface-variant">of 5 done</span>
                </div>
                <ProgressBar value={3} max={5} label="Forms done" />
              </Card>
              <Card>
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-primary">IT 314</span>
                    <h3 className="font-title text-title-md">Web Systems and Technologies</h3>
                    <p className="text-body-sm text-on-surface-variant">Sample Instructor · BSIT 3A Day</p>
                  </div>
                  <PillButton href="#">Rate</PillButton>
                </div>
              </Card>
              <div className="flex flex-wrap gap-gutter-sm">
                <StatusChip status="not_started" />
                <StatusChip status="in_progress" />
                <StatusChip status="done" />
                <StatusChip status="not_mine" />
              </div>
              <TextField label="Student ID" icon="badge" placeholder="1234567" inputMode="numeric" />
              <TextField label="Password" icon="lock" type="password" placeholder="Enter your password" />
              <TextField label="Student ID" icon="badge" defaultValue="12" error="Student IDs have 7 digits." />
              <div className="flex flex-wrap gap-gutter-sm">
                <PillButton>Filled</PillButton>
                <PillButton variant="tonal">Tonal</PillButton>
                <PillButton variant="outlined">Outlined</PillButton>
                <PillButton variant="text">Text</PillButton>
                <PillButton disabled>Disabled</PillButton>
              </div>
              <PillButton block large icon="send">
                Submit
              </PillButton>
            </main>
            <BottomNav current="/forms" />
          </div>
        </div>
      </section>

      {/* ---------- SAO (Slate) ---------- */}
      {/* A desktop design: on a phone it scrolls sideways rather than squeezing to nothing. */}
      <section className="theme-sao overflow-x-auto bg-background font-body text-ink">
        <div className="flex min-w-[1200px] border-t border-line">
          <div className="[&>aside]:static [&>aside]:h-auto">
            <Sidebar
              embedded
              current="/admin/results"
              admin={{ name: "Sample Admin", title: "SAST Focal Person" }}
              signOut={kitSignOut}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar
              title="SAO kit · Slate"
              subtitle="Every SAO component on its own theme"
              period={{ label: "First Semester, SY 2026-2027", status: "open" }}
              actions={<Button variant="secondary" icon="notifications" aria-label="Notifications" />}
            />
            <main className="flex max-w-[1200px] flex-col gap-6 p-8">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Active Evaluation Period"
                  icon="calendar_today"
                  value="SY 2026-2027"
                  note="First Semester"
                />
                <StatCard label="Forms Submitted" icon="assignment_turned_in" value="1,234" note="of 2,000 expected" />
                <StatCard
                  label="Completion Rate"
                  icon="donut_large"
                  value="61.7%"
                  chip={{ text: "open", tone: "success" }}
                />
                <StatCard
                  label="Flagged Instructors"
                  icon="warning"
                  tone="danger"
                  value="3"
                  chip={{ text: "provisional", tone: "warning" }}
                  note="Overall Satisfactory or lower"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button icon="add">Primary</Button>
                <Button variant="secondary" icon="download">
                  Secondary
                </Button>
                <Button variant="ghost">Ghost</Button>
                <Button variant="danger" icon="delete">
                  Danger
                </Button>
                <Button size="sm" variant="secondary">
                  Small
                </Button>
                <Button disabled>Disabled</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {(["O", "VS", "S", "F", "U"] as const).map((vd) => (
                  <VdBadge key={vd} vd={vd} />
                ))}
                <Badge tone="success" dot>
                  Open
                </Badge>
                <Badge>Draft</Badge>
                <Badge tone="warning">Provisional</Badge>
                <Badge tone="danger" dot>
                  Unsolved
                </Badge>
                <Badge tone="primary">SAO Admin</Badge>
              </div>
              <div className="grid max-w-2xl grid-cols-2 gap-4">
                <Input label="Email" icon="mail" type="email" placeholder="admin@ctu.edu.ph" />
                <Input label="Student ID" mono placeholder="1234567" />
                <Input label="Search" icon="search" placeholder="Search instructors" />
                <Input label="Course code" defaultValue="IT" error="Course code not found." />
                <PasswordInput label="Password" icon="lock" defaultValue="sample-password" />
                <CodeInput />
              </div>
              <div className="flex max-w-2xl flex-col gap-2">
                <Notice tone="danger">Too many tries. Try again in 15 minutes.</Notice>
                <Notice tone="warning">SAO sign-in isn&apos;t available yet: Supabase is not configured.</Notice>
                <Notice tone="info">You were signed out after 30 minutes without activity.</Notice>
              </div>
              <DataTable
                caption="Sample consolidated results"
                rows={SAMPLE}
                rowKey={(r) => r.id}
                highlight={flagged}
                columns={[
                  {
                    key: "name",
                    header: "Instructor",
                    cell: (r) => <span className="font-title text-title-md">{r.name}</span>,
                  },
                  { key: "m", header: "Management", numeric: true, cell: (r) => r.m },
                  { key: "p", header: "Performance", numeric: true, cell: (r) => r.p },
                  { key: "s", header: "Personality", numeric: true, cell: (r) => r.s },
                  { key: "o", header: "Overall", numeric: true, cell: (r) => <strong>{r.overall}</strong> },
                  { key: "vd", header: "VD", cell: (r) => <VdBadge vd={r.vd} /> },
                ]}
              />
              <DataTable
                caption="Empty"
                rows={[] as Row[]}
                rowKey={(r) => r.id}
                columns={[{ key: "x", header: "Empty state", cell: () => null }]}
              />
            </main>
          </div>
        </div>
      </section>
    </div>
  );
}

/** The kit's Sign out button does nothing. */
async function kitSignOut() {
  "use server";
}
