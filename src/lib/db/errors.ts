/** What Supabase/PostgREST returns when a write fails. */
export type DbError = { code?: string; message: string } | null | undefined;

/**
 * A sentence the SAO can act on for the database errors a hand edit can hit, or null for anything else
 * (which is a bug and should be thrown, not shown).
 * - 23505 unique_violation: the record already exists.
 * - 23503 foreign_key_violation: something still uses it (delete) or it points at nothing (save).
 * - P0001 raise exception: a rule in SQL (docs/DATA-MODEL.md); its message is already written for people.
 */
export function dbMessage(error: DbError, what: { duplicate: string; inUse?: string }): string | null {
  if (!error) return null;
  switch (error.code) {
    case "23505":
      return what.duplicate;
    case "23503":
      return what.inUse ?? "That record is still linked to others, so this can't be done.";
    case "P0001":
      return sentence(error.message);
    default:
      return null;
  }
}

const sentence = (m: string) => {
  const s = m.trim();
  return s ? s[0]!.toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? "" : ".") : "The database refused this change.";
};
