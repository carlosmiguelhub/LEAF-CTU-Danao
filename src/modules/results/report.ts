/**
 * Page layout of the per-college SAST Consolidated Report (docs/SPEC.md > Consolidated report): long bond,
 * 56 rows on page 1 (under the letterhead and title), more on later pages, and the signature block kept with
 * the last rows: it never sits alone on a page. Rows have a fixed height, so these counts are exact.
 */

export const REPORT_LAYOUT = {
  /** Rows under the letterhead and title block. */
  firstPage: 56,
  /** Rows on a page with only the table header. */
  laterPage: 66,
  /** Height of the signature block, in rows. */
  signatureRows: 8,
  /** Rows that move with the signature block when it doesn't fit on the last page. */
  keepWithSignature: 3,
} as const;

export type Layout = { firstPage: number; laterPage: number; signatureRows: number; keepWithSignature: number };

/** [start, end) row ranges per page; the signature block goes on the last one. */
export type ReportPage = { start: number; end: number; signature: boolean };

export function paginateReport(rows: number, layout: Layout = REPORT_LAYOUT): ReportPage[] {
  if (rows <= 0) throw new Error("a report needs at least one row");
  if (layout.keepWithSignature + layout.signatureRows > layout.laterPage) throw new Error("signature can't fit");
  const cap = (i: number) => (i === 0 ? layout.firstPage : layout.laterPage);
  const pages: ReportPage[] = [];
  for (let start = 0; start < rows;) {
    const end = Math.min(rows, start + cap(pages.length));
    pages.push({ start, end, signature: false });
    start = end;
  }
  const last = pages[pages.length - 1]!;
  if (last.end - last.start + layout.signatureRows <= cap(pages.length - 1)) {
    last.signature = true;
    return pages;
  }
  // No room: the last few rows go over with the signature block.
  const keep = Math.min(layout.keepWithSignature, last.end - last.start);
  const moved = { start: last.end - keep, end: last.end, signature: true };
  last.end -= keep;
  if (last.end === last.start) pages.pop();
  pages.push(moved);
  return pages;
}
