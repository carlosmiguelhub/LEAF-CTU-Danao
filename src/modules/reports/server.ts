import "server-only";
import { db } from "@/lib/db/server";
import { adminNames } from "@/modules/audit/server";
import { countedPeriods, type PeriodOption } from "@/modules/progress/server";
import { describeActor } from "@/modules/audit/describe";

/** Report downloads (audit_log 'report.download'), so the SAO sees which colleges were sent theirs. */

export type ReportDownload = { at: string; who: string; kind: "college" | "instructor"; label: string };

export async function reportDownloads(periodId: number, limit = 30): Promise<ReportDownload[]> {
  const [names, { data, error }] = await Promise.all([
    adminNames(),
    db()
      .from("audit_log")
      .select("at, actor, detail")
      .eq("action", "report.download")
      .eq("detail->>period", String(periodId))
      .order("at", { ascending: false })
      .limit(limit),
  ]);
  if (error) throw new Error(`report downloads: ${error.message}`);
  return (data ?? []).map((r) => {
    const d = (r.detail ?? {}) as { kind?: string; college?: string; name?: string };
    return {
      at: r.at,
      who: describeActor(r.actor, names),
      kind: d.kind === "instructor" ? "instructor" : "college",
      label: d.kind === "instructor" ? (d.name ?? "Instructor") : `${d.college ?? "?"} consolidated report`,
    };
  });
}

/** The period a download asks for. Null if there is no such period with forms. */
export async function periodById(id: number | null): Promise<PeriodOption | null> {
  if (!id) return null;
  return (await countedPeriods()).find((p) => p.id === id) ?? null;
}

/** Shared refusal: results are provisional while the period is open, so no PDF yet (docs/SPEC.md). */
export const PROVISIONAL_NO_PDF =
  "This period is still open, so its results are provisional. The PDF is ready once the period closes.";

export function pdfResponse(pdf: Buffer, fileName: string) {
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
