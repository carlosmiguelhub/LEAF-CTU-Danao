import { cronAuthorized } from "@/lib/cron";
import { pushPending, writeScheduledNotices } from "@/modules/notifications/server";

/**
 * The 8:00 AM (Manila) reminder job (vercel.json "crons", 00:00 UTC): writes the notices due today for the open
 * period ("open", 2 days left, last day), then pushes them and any left from the night (a period opened after
 * 8 PM) to the phones that allowed it. Each notice goes once per student and period, so a second run sends
 * nothing new. Called with `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    const written = await writeScheduledNotices();
    const push = await pushPending();
    return Response.json({ written, ...push });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
