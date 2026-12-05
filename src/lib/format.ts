/** Dates and times as LEAF shows them: always Asia/Manila, whatever the server's or browser's clock says. */

const TZ = "Asia/Manila";

const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

/** "Dec 5, 2026" */
export const formatDate = (v: string | Date) => dateFmt.format(new Date(v));

/** "Dec 5, 2026, 8:05 PM" */
export const formatDateTime = (v: string | Date) => `${formatDate(v)}, ${timeFmt.format(new Date(v))}`;
