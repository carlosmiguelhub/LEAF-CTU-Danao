/**
 * Supabase returns an embedded table as a list, except when the link is one-to-one (a unique foreign key, like
 * period_classes.class_id): then it is one object, or null when there is none. These read either shape.
 */
export type Embedded<T> = T | T[] | null | undefined;

/** The embedded rows as a list, whatever shape Supabase sent. */
export const embedList = <T>(v: Embedded<T>): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);

/** Whether there is at least one embedded row. */
export const hasEmbedded = <T>(v: Embedded<T>): boolean => embedList(v).length > 0;
