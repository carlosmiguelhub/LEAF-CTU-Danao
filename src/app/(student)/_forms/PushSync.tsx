"use client";

import { useEffect } from "react";
import { readPhone } from "@/modules/notifications/phone";
import { saveMySubscription } from "../notifications/actions";

/**
 * If this phone already has reminders on, tie them to whoever is signed in now. On a shared phone the next
 * student's reminders replace the last one's instead of continuing to arrive for them. Shows nothing.
 */
export function PushSync({ publicKey }: { publicKey: string | null }) {
  useEffect(() => {
    if (!publicKey) return;
    void readPhone(publicKey).then(({ state, sub }) => {
      if (state === "on" && sub) void saveMySubscription(sub);
    });
  }, [publicKey]);
  return null;
}
