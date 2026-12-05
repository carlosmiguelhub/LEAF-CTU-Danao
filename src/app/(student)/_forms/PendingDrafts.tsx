"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StudentNotice } from "@/components/student/StudentNotice";
import { useOnline } from "@/lib/use-online";
import { sendDrafts } from "../rate/sync";

/**
 * My forms: sends answers this phone still holds (saved offline, or before the session ran out), then
 * refreshes the list. Shows a note while any are waiting.
 */
export function PendingDrafts({ student, period }: { student: number; period: number | null }) {
  const router = useRouter();
  const online = useOnline();
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void sendDrafts(student, period).then(({ sent, waiting }) => {
      if (cancelled) return;
      setWaiting(waiting);
      if (sent > 0) router.refresh();
    });
    return () => {
      cancelled = true;
    };
  }, [student, period, online, router]);

  if (!waiting) return null;
  const n = `${waiting} answer${waiting === 1 ? "" : "s"}`;
  return (
    <StudentNotice tone="info">
      {online
        ? `${n} saved on this phone couldn't be sent yet. LEAF will try again when you come back to this page.`
        : `You're offline. ${n} saved on this phone will be sent when you're back online.`}
    </StudentNotice>
  );
}
