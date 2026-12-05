import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import { type Change, type Draft, type DraftRef, afterSaved, draftKey, withChange } from "./drafts";

/**
 * Rating drafts on this phone (IndexedDB "leaf", store "drafts"). Browser only. Every call fails soft: when
 * IndexedDB is missing or refuses (private mode, storage full), the form still saves straight to the server,
 * just without the offline copy, and `available()` says so.
 */

interface LeafDb extends DBSchema {
  drafts: { key: string; value: Draft; indexes: { student: number } };
}

let opening: Promise<IDBPDatabase<LeafDb> | null> | null = null;

function open(): Promise<IDBPDatabase<LeafDb> | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  opening ??= openDB<LeafDb>("leaf", 1, {
    upgrade(db) {
      const store = db.createObjectStore("drafts", { keyPath: "key" });
      store.createIndex("student", "student");
    },
  }).catch(() => null);
  return opening;
}

/** Whether drafts can be kept on this device. */
export async function available(): Promise<boolean> {
  return (await open()) !== null;
}

export async function getDraft(r: DraftRef): Promise<Draft | undefined> {
  try {
    return (await (await open())?.get("drafts", draftKey(r))) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Read-modify-write in one transaction, so two quick taps can't overwrite each other. */
async function update(r: DraftRef, fn: (d: Draft | undefined) => Draft | null): Promise<boolean> {
  try {
    const db = await open();
    if (!db) return false;
    const tx = db.transaction("drafts", "readwrite");
    const next = fn(await tx.store.get(draftKey(r)));
    if (next) await tx.store.put(next);
    else await tx.store.delete(draftKey(r));
    await tx.done;
    return true;
  } catch {
    return false;
  }
}

/** Keep a tap or comment edit on the phone. Resolves false when it couldn't be kept. */
export const recordChange = (r: DraftRef, c: Change) => update(r, (d) => withChange(d, r, c, Date.now()));

/** The server confirmed a change: forget it here (unless a newer value is waiting). */
export const markSaved = (r: DraftRef, c: Change) => update(r, (d) => afterSaved(d, c));

export const deleteDraft = (r: DraftRef) => update(r, () => null);

/** Every draft of one student on this phone. */
export async function draftsOf(student: number): Promise<Draft[]> {
  try {
    return (await (await open())?.getAllFromIndex("drafts", "student", student)) ?? [];
  } catch {
    return [];
  }
}

/** Log out: no answers linger on a shared or borrowed phone. */
export async function clearAllDrafts(): Promise<void> {
  try {
    await (await open())?.clear("drafts");
  } catch {
    // Nothing kept, or nothing we can do.
  }
}
