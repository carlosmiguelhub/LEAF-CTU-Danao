import { cronAuthorized } from "@/lib/cron";
import { db } from "@/lib/db/server";

/**
 * Closes every open period whose end date has passed (close_due_periods, audited as 'system').
 * Called by Vercel Cron (vercel.json) with `Authorization: Bearer $CRON_SECRET`. Students already can't save
 * after the end date; this makes the closing official and freezes the report snapshot.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { data, error } = await db().rpc("close_due_periods");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ closed: Number(data ?? 0) });
}
