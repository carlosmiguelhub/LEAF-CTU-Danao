import type { Metadata } from "next";
import Link from "next/link";
import { StatCard } from "@/components/sao/StatCard";
import { Icon } from "@/components/ui/Icon";
import type { IconName } from "@/components/ui/icon-names";
import { requireAdmin } from "@/lib/auth/admin";
import { AdminTopBar } from "./AdminTopBar";

export const metadata: Metadata = { title: "Dashboard" };

const GETTING_STARTED: { href: string; icon: IconName; title: string; text: string }[] = [
  {
    href: "/admin/imports",
    icon: "upload_file",
    title: "Import this semester's records",
    text: "Instructors, subjects, classes and students from the registrar's workbooks.",
  },
  {
    href: "/admin/periods",
    icon: "calendar_month",
    title: "Open an evaluation period",
    text: "Choose the colleges, check how many classes will be rated, then open it to students.",
  },
  {
    href: "/admin/settings",
    icon: "person_add",
    title: "Add a second SAO account",
    text: "So a lost phone never locks everyone out.",
  },
];

/** Dashboard (dashboard/code.html). Live counts arrive in Phase 9; until then, the tiles and the first steps. */
export default async function DashboardPage() {
  await requireAdmin();
  return (
    <>
      <AdminTopBar title="Dashboard" subtitle="Live monitoring and completion metrics" />
      <main className="flex max-w-[1200px] flex-col gap-6 p-8">
        <section
          aria-label="Key metrics"
          className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-4"
        >
          <StatCard label="Active evaluation period" icon="calendar_today" value="—" note="No period is open" />
          <StatCard
            label="Forms submitted"
            icon="assignment_turned_in"
            value="—"
            note="Counts start when a period opens"
          />
          <StatCard label="Completion rate" icon="donut_large" value="—" note="Submitted ÷ forms due" />
          <StatCard
            label="Flagged instructors"
            icon="warning"
            tone="danger"
            value="—"
            note="Rated Satisfactory or lower, after closing"
          />
        </section>

        <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-6">
          <header className="flex flex-col gap-0.5">
            <h2 className="font-title text-title-lg text-ink">Getting started</h2>
            <p className="font-body text-body-sm text-ink-2">Nothing to monitor yet. Set up the semester first.</p>
          </header>
          <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {GETTING_STARTED.map((s, i) => (
              <li key={s.href}>
                <Link
                  href={s.href}
                  className="duration-state-change flex h-full flex-col gap-2 rounded-lg border border-line bg-surface-2 p-4 transition-colors hover:border-primary"
                >
                  <span className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft font-mono text-mono-sm text-on-primary-soft">
                      {i + 1}
                    </span>
                    <Icon name={s.icon} className="text-[20px] text-primary" />
                  </span>
                  <span className="font-title text-title-md text-ink">{s.title}</span>
                  <span className="font-body text-body-sm text-ink-2">{s.text}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
