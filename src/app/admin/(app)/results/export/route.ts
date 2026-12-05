import { requireAdmin } from "@/lib/auth/admin";
import { audit } from "@/lib/audit";
import { toCsv } from "@/lib/csv";
import { countedPeriods, pickPeriod } from "@/modules/progress/server";
import { fileSlug } from "@/modules/reports/text";
import { readResultsParams } from "@/modules/results/params";
import { instructorResults } from "@/modules/results/server";
import { filterRows, resultsCsv, sortRows } from "@/modules/results/table";

/**
 * The Results table as a CSV, filtered and sorted as on screen. Means and counts only. While the period is open
 * every row says "Provisional" and so does the file name. Logged.
 */
export async function GET(request: Request) {
  const admin = await requireAdmin();
  const p = readResultsParams(Object.fromEntries(new URL(request.url).searchParams));
  const period = pickPeriod(await countedPeriods(), p.period);
  if (!period) return new Response("No period has opened yet.", { status: 404 });
  const provisional = period.status === "open";
  const rows = sortRows(filterRows(await instructorResults(period.id), p), p.sort);
  await audit(admin.userId, "results.export", String(period.id), {
    college: p.college,
    program: p.program,
    flagged: p.flagged,
    instructors: rows.length,
    provisional,
  });
  const name = `leaf-results-${fileSlug(period.label).toLowerCase()}${provisional ? "-provisional" : ""}.csv`;
  return new Response(toCsv(resultsCsv(rows, provisional)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
