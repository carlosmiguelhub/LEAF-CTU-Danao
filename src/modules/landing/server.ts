import "server-only";
import { openPeriod } from "@/modules/forms/server";
import type { LandingPeriod } from "./period";

/** How long the landing page waits for the database before it shows without the period. */
const WAIT_MS = 3_000;

/** The open period for the public landing page; null when none is open, undefined when it can't be read in time. */
export async function landingPeriod(): Promise<LandingPeriod | null | undefined> {
  let timer: NodeJS.Timeout | undefined;
  const tooSlow = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer in ${WAIT_MS} ms`)), WAIT_MS);
  });
  try {
    return await Promise.race([openPeriod(), tooSlow]);
  } catch (e) {
    console.error("landing page: the open period couldn't be read:", e instanceof Error ? e.message : e);
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
