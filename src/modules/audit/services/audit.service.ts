import "server-only";

import { z } from "zod";
import { measureServerOperation } from "@/lib/performance/server-performance";
import { createClient } from "@/lib/supabase/server";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";

export type AuditItem = {
  id: string;
  actor: string;
  module: string;
  action: string;
  entity: string;
  description: string;
  severity: "INFO" | "WARNING" | "CRITICAL";
  createdAt: string;
};

export const AUDIT_PAGE_SIZE = 20;
export type AuditSearchParams = { antes?: string | string[]; depois?: string | string[] };
const cursorSchema = z.tuple([z.iso.datetime({ offset: true }), z.guid()]);

function readCursor({ antes, depois }: AuditSearchParams) {
  if (antes !== undefined && depois !== undefined) return null;
  const raw = antes ?? depois;
  if (typeof raw !== "string" || raw.length > 70) return null;
  const parsed = cursorSchema.safeParse(raw.split("_"));
  if (!parsed.success) return null;
  return { createdAt: parsed.data[0], id: parsed.data[1], newer: depois !== undefined };
}

function cursorFor(item: AuditItem) {
  // Preserve the database's microseconds. A JavaScript Date would truncate them.
  return `${item.createdAt}_${item.id}`;
}

export async function getAuditLogs(params: AuditSearchParams) {
  const context = await requireAccessContext(PERMISSIONS.auditView);
  const supabase = await createClient();
  const cursor = readCursor(params);
  const ascending = cursor?.newer ?? false;
  let query = supabase
    .from("audit_logs")
    .select("id, actor_email, module, action, entity_label, entity_type, description, severity, created_at")
    .eq("church_id", context.church.id);
  if (cursor) {
    const { createdAt, id } = cursor;
    const operator = ascending ? "gt" : "lt";
    // Start the index scan at the cursor's timestamp, then break ties by id.
    query = ascending ? query.gte("created_at", createdAt) : query.lte("created_at", createdAt);
    query = query.or(`created_at.${operator}.${createdAt},and(created_at.eq.${createdAt},id.${operator}.${id})`);
  }
  const { data, error } = await measureServerOperation("audit.page", () => query
    .order("created_at", { ascending }).order("id", { ascending }).limit(AUDIT_PAGE_SIZE + 1),
    { route: "/auditoria", supabaseCalls: 1 });
  if (error || !data) return null;

  const more = data.length > AUDIT_PAGE_SIZE;
  const items: AuditItem[] = data.slice(0, AUDIT_PAGE_SIZE).map((row) => ({
    id: row.id,
    actor: row.actor_email ?? "Rotina do sistema",
    module: row.module,
    action: row.action,
    entity: row.entity_label ?? row.entity_type ?? "—",
    description: row.description ?? "Ação registrada pelo sistema.",
    severity: row.severity as AuditItem["severity"],
    createdAt: row.created_at,
  }));
  if (ascending) items.reverse();
  return {
    items,
    hasCursor: Boolean(cursor),
    previous: items.length && (ascending ? more : cursor) ? cursorFor(items[0]) : null,
    next: items.length && (ascending || more) ? cursorFor(items[items.length - 1]) : null,
  };
}
