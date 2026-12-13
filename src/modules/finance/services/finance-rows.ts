import "server-only";

// PostgREST may cap a response below the requested range. Each caller orders
// by a stable, unique key and builds a fresh, scoped query for every page.
type Page<T> = { data: T[] | null; error: unknown; count: number | null };

export async function readFinanceRows<T>(
  load: (from: number, to: number) => PromiseLike<Page<T>>,
  key: (row: T) => string | number,
) {
  const rows: T[] = [];
  const seen = new Set<string | number>();
  let total: number | undefined;
  do {
    const { data, count, error } = await load(rows.length, rows.length + 999);
    if (error || !Array.isArray(data) || count === null || !Number.isSafeInteger(count) ||
        (total !== undefined && total !== count) || rows.length + data.length > count ||
        (rows.length < count && !data.length)) throw new Error("UNAVAILABLE");
    total = count;
    for (const row of data) {
      const id = key(row);
      if (id == null || seen.has(id)) throw new Error("UNAVAILABLE");
      seen.add(id);
      rows.push(row);
    }
  } while (rows.length < total);
  return rows;
}
