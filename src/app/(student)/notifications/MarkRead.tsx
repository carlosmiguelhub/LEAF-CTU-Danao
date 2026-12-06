"use client";

import { useEffect } from "react";
import { markNoticesRead } from "./actions";

/** Opening the list marks everything read. The page still shows which were new on this visit. */
export function MarkRead({ unread }: { unread: boolean }) {
  useEffect(() => {
    if (unread) void markNoticesRead();
  }, [unread]);
  return null;
}
