import "server-only";
import { isDeepStrictEqual } from "node:util";

export class EventReportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EventReportError";
  }
}

function incomplete(): never {
  throw new EventReportError("Não foi possível conferir todos os dados do evento. Atualize a página e tente novamente.");
}

type EventPage<T> = { data: T[] | null; count: number | null; error: unknown };

// Every caller must supply a fresh query with an exact count and a unique final sort key.
export async function completeEventRows<T extends { id: string }>(
  read: (from: number, to: number) => PromiseLike<EventPage<T>>,
) {
  const data: T[] = [];
  const seen = new Set<string>();
  const size = 1000;
  let total: number | undefined;
  do {
    const from = data.length;
    const page = await read(from, from + size - 1);
    if (page.error || !page.data || page.count === null) incomplete();
    total ??= page.count;
    if (page.count !== total || page.data.length !== Math.min(size, total - from)) incomplete();
    for (const row of page.data) {
      if (!row.id || seen.has(row.id)) incomplete();
      seen.add(row.id);
      data.push(row);
    }
  } while (data.length < total);
  return { data, error: null };
}

// Timestamps describe the render. Every field that determines the output must still agree.
export function verifyReport<T extends object>(before: T, after: T) {
  if (!isDeepStrictEqual({ ...before, issuedAt: null }, { ...after, issuedAt: null })) incomplete();
}

export async function confirmExport(record: () => PromiseLike<{ error: unknown }>) {
  try {
    const result = await record();
    if (result.error === null) return;
  } catch {
    // A lost response does not confirm that the audit record was committed.
  }
  throw new EventReportError("Não foi possível confirmar a auditoria da emissão. Tente novamente.");
}
