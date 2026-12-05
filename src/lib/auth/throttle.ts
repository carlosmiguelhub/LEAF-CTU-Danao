import "server-only";
import { db } from "@/lib/db/server";
import { LOCK_MINUTES } from "./limits";

/** Server wrappers for the throttle_* SQL functions (supabase/migrations/20261205000005_throttle.sql). */

const asDate = (v: unknown) => (v ? new Date(v as string) : null);

/** The running lock among these keys, if any. */
export async function lockedUntil(keys: string[]): Promise<Date | null> {
  const { data, error } = await db().rpc("throttle_locked", { p_keys: keys });
  if (error) throw new Error(`throttle_locked: ${error.message}`);
  return asDate(data);
}

/** Count a failure; returns the lock end if this key is now locked. */
export async function recordFailure(key: string, max: number): Promise<Date | null> {
  const { data, error } = await db().rpc("throttle_fail", {
    p_key: key,
    p_max: max,
    p_window_minutes: LOCK_MINUTES,
    p_lock_minutes: LOCK_MINUTES,
  });
  if (error) throw new Error(`throttle_fail: ${error.message}`);
  return asDate(data);
}

export async function clearFailures(key: string): Promise<void> {
  const { error } = await db().rpc("throttle_clear", { p_key: key });
  if (error) throw new Error(`throttle_clear: ${error.message}`);
}

/** Failures still counting on a key (for "ask for Turnstile after N tries"). */
export async function failureCount(key: string): Promise<number> {
  const { data, error } = await db().rpc("throttle_failures", { p_key: key, p_window_minutes: LOCK_MINUTES });
  if (error) throw new Error(`throttle_failures: ${error.message}`);
  return Number(data ?? 0);
}
