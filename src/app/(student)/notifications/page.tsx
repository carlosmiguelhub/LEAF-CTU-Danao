import type { Metadata } from "next";
import Link from "next/link";
import { AppBar } from "@/components/student/AppBar";
import { BottomNav } from "@/components/student/BottomNav";
import { StudentFrame } from "@/components/student/StudentFrame";
import { cx } from "@/components/ui/cx";
import { Icon } from "@/components/ui/Icon";
import { requireStudent } from "@/lib/auth/student";
import { formatDateTime } from "@/lib/format";
import { myNotices } from "@/modules/notifications/server";
import { readVapid } from "@/modules/notifications/push";
import { MarkRead } from "./MarkRead";
import { RemindersCard } from "./RemindersCard";

export const metadata: Metadata = { title: "Notifications" };

/**
 * The bell's page (docs/plans/notifications.md): phone reminders on or off, and every message, newest first.
 * Messages carry counts and dates only, never an instructor, subject or score.
 */
export default async function NotificationsPage() {
  const student = await requireStudent();
  const notices = await myNotices(student.id);
  const unread = notices.some((n) => !n.read);

  return (
    <StudentFrame withNav>
      <AppBar back={{ href: "/forms", label: "My Forms" }} title="Notifications" />
      <main className="flex flex-col gap-gutter-lg px-page-margin py-gutter-lg">
        <RemindersCard publicKey={readVapid()?.publicKey ?? null} />

        <section className="flex flex-col gap-gutter-sm" aria-label="Messages">
          <h1 className="font-title text-title-md text-on-surface">Messages</h1>
          {notices.length === 0 ? (
            <div className="flex flex-col items-center gap-gutter-sm rounded-md bg-surface-container-low px-gutter-lg py-section text-center">
              <Icon name="notifications" className="text-[40px] text-on-surface-variant" />
              <p className="font-body text-body-md text-on-surface-variant">
                No messages yet. LEAF tells you here when an evaluation opens and before it closes.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              {notices.map((n) => (
                <li key={n.id}>
                  <Link
                    href={n.link}
                    className={cx(
                      "flex items-start gap-gutter-md rounded-md border p-gutter-md transition-colors hover:bg-surface-container",
                      n.read
                        ? "border-outline-variant/60 bg-surface-container-low"
                        : "border-primary/40 bg-primary-container/40",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cx("mt-2 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-primary")}
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
                      <span className="font-title text-title-sm text-on-surface">
                        {n.title}
                        {!n.read && <span className="sr-only"> (new)</span>}
                      </span>
                      <span className="font-body text-body-md text-on-surface-variant">{n.body}</span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        {formatDateTime(n.createdAt)}
                      </span>
                    </span>
                    <Icon name="chevron_right" className="mt-1 text-[20px] text-on-surface-variant" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <MarkRead unread={unread} />
      <BottomNav current="/forms" />
    </StudentFrame>
  );
}
