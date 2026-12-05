import { deleteDraft, draftsOf, markSaved } from "@/modules/forms/draft-store";
import { type Change, type DraftRef, pendingChanges } from "@/modules/forms/drafts";
import { isSignedOut } from "@/modules/forms/messages";
import type { Send, SendResult } from "@/modules/forms/queue";
import { saveAnswer, saveComment } from "./actions";

/** The autosave queue key of a change: a newer value for the same item replaces a waiting one. */
export const queueKey = (c: Change) => (c.kind === "answer" ? `item:${c.item}` : "comment");

/** Send one change to the server; once it is saved, forget it on the phone. */
export function sendChange(r: DraftRef, c: Change): Send {
  return async () => {
    const result =
      c.kind === "answer"
        ? await saveAnswer({ classId: r.classId, item: c.item, score: c.score })
        : await saveComment({ classId: r.classId, text: c.text });
    if (result.ok) await markSaved(r, c);
    return result;
  };
}

/**
 * Send every draft this student left on the phone (My forms, after signing in or coming back online). Drafts
 * from another period are dropped, and so is a form the server will never take (closed or already sent).
 * Stops at the first failure that a retry might fix. Returns how many changes were sent and how many wait.
 */
export async function sendDrafts(student: number, period: number | null): Promise<{ sent: number; waiting: number }> {
  let sent = 0;
  outer: for (const d of await draftsOf(student)) {
    if (d.period !== period) {
      await deleteDraft(d);
      continue;
    }
    for (const c of pendingChanges(d)) {
      let r: SendResult;
      try {
        r = await sendChange(d, c)();
      } catch {
        break outer; // offline or LEAF unreachable: try again later
      }
      if (r.ok) sent++;
      else if (r.final && !isSignedOut(r.error)) {
        await deleteDraft(d);
        continue outer;
      } else break outer;
    }
  }
  const waiting = (await draftsOf(student)).reduce((n, d) => n + pendingChanges(d).length, 0);
  return { sent, waiting };
}
