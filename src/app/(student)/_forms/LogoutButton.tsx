"use client";

import { PillButton } from "@/components/student/PillButton";
import { clearAllDrafts } from "@/modules/forms/draft-store";
import { turnOff } from "@/modules/notifications/phone";
import { signOutStudent } from "../actions";

/**
 * Log out: first forget every draft on this phone (shared lab PCs, borrowed phones) and stop its reminders,
 * then end the session (which also forgets the student's phones on the server).
 */
export function LogoutButton() {
  return (
    <form
      action={async () => {
        await clearAllDrafts();
        await turnOff().catch(() => null);
        await signOutStudent();
      }}
    >
      <PillButton type="submit" variant="outlined" icon="logout" block large>
        Log out
      </PillButton>
    </form>
  );
}
