"use client";

import { PillButton } from "@/components/student/PillButton";
import { clearAllDrafts } from "@/modules/forms/draft-store";
import { signOutStudent } from "../actions";

/** Log out: first forget every draft on this phone (shared lab PCs, borrowed phones), then end the session. */
export function LogoutButton() {
  return (
    <form
      action={async () => {
        await clearAllDrafts();
        await signOutStudent();
      }}
    >
      <PillButton type="submit" variant="outlined" icon="logout" block large>
        Log out
      </PillButton>
    </form>
  );
}
