import "server-only";

const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Every row of a query, in pages (Supabase returns at most 1,000 per request). The query must have a stable
 * order. Use for reference lists (instructors, subjects); not for anything that can grow without bound.
 */
export async function fetchAll<T>(page: (from: number, to: number) => Page<T>, what: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(`${what}: ${error.message}`);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}
