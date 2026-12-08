import type { AccessPage, AccessSummary } from "../types/user-management.types";

type DirectoryRow = AccessSummary & { profileId: string };

export async function readDirectoryPage(
  read: (offset: number, size: number) => Promise<DirectoryRow[]>, start: number, pageSize: number,
): Promise<AccessPage> {
  const items: AccessSummary[] = [];
  let batchSize = pageSize + 1;
  let previousAccountant: string | null = null;
  let offset = start;
  for (;;) {
    const rows = await read(offset, batchSize);
    for (const { profileId, ...item } of rows) {
      const group = item.role === "ACCOUNTANT" ? profileId + "/" + item.status : null;
      if (group && group === previousAccountant) {
        items[items.length - 1].targetName += ", " + item.targetName;
      } else {
        if (items.length === pageSize) return { items, next: offset };
        items.push(item);
      }
      previousAccountant = group;
      offset++;
    }
    if (rows.length < batchSize) return { items, next: null };
    // Grow subsequent reads when multi-unit accountants fill a batch.
    batchSize = Math.min(250, batchSize * 2);
  }
}

export function profileSearch(query: string) {
  // Quote PostgREST's operand and escape the literal text for PostgreSQL's imatch.
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return ["full_name", "display_name", "email"].map(column => column + ".imatch." + JSON.stringify(literal)).join(",");
}
