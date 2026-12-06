import { AppBarIconButton } from "@/components/student/AppBar";
import { unreadCount } from "@/modules/notifications/server";

/** The bell at the top right of the student's main pages: a dot when something is unread. */
export async function NotificationBell({ studentId }: { studentId: number }) {
  const unread = await unreadCount(studentId).catch(() => 0);
  return (
    <AppBarIconButton
      icon="notifications"
      href="/notifications"
      label={unread ? `Notifications, ${unread} new` : "Notifications"}
      dot={unread > 0}
    />
  );
}
