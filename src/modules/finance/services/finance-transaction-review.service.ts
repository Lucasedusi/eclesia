import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FinanceContext } from "../types/finance.types";
import { throwFinanceDatabaseError } from "../utils/finance-errors";

export const transactionFields = "id,created_by,created_at,transaction_date,reference_month,reference_year,transaction_type,amount,status,revision,person_name,beneficiary_name,category_name,department_name,classification_name,description,document_number,attendance_id,cashbox_id,payment_method_id,member_id,contributor_kind,contributor_congregation_id,category_id,department_id,tithe_classification_id,notes,payment_reference";

const revision = z.object({ id: z.string(), revision: z.int().positive(), created_by: z.string().nullable() });
const count = z.array(z.object({ count: z.int().nonnegative() })).length(1);
const payment = z.object({
  receipts: z.array(z.object({
    id: z.string(), receipt_number: z.string(), revision: z.int(), receipt_status: z.string(),
  })),
  receiptCount: count,
});
const projection = z.looseObject({
  ...revision.shape,
  ...payment.shape,
  attendance_id: z.string().nullable(),
  attendance: payment.extend({ revision: z.int() }).nullable(),
  documents: z.array(z.object({ id: z.string(), file_name: z.string() })),
  documentCount: count,
  revisions: z.array(revision),
  revisionCount: count,
});
type Projection = z.infer<typeof projection>;

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

// Both paths pass the same authorized columns. Do not hash print counters or the
// transaction snapshots. Revision rows are immutable (immutable_finance_revisions).
export async function financeReview(
  context: FinanceContext,
  t: z.infer<typeof revision>,
  receipts: Projection["receipts"],
  documents: Projection["documents"],
  revisions: Projection["revisions"],
  attendanceRevision: number | null,
) {
  const actorIds = [t.created_by, ...revisions.map((revision) => revision.created_by)];
  const ids = [...new Set(actorIds.filter((actor) => actor !== null))];
  const names = new Map<string, string>();
  for (let start = 0; start < ids.length; start += 50) {
    // Finance readers may not browse profiles. Only resolve actors of this
    // RLS-authorized transaction, including past memberships in its church.
    const { data: authors, error: authorError } = await createAdminClient()
      .from("profiles")
      .select("id,full_name,display_name,user_church_access!user_church_access_profile_id_fkey!inner(church_id)")
      .eq("user_church_access.church_id", context.churchId)
      .in("id", ids.slice(start, start + 50));
    if (authorError) throwFinanceDatabaseError(authorError);
    for (const profile of authors ?? []) {
      const name = profile.full_name?.trim() || profile.display_name?.trim();
      if (name) names.set(profile.id, name);
    }
  }
  const { profile, access } = context.auth;
  const reviewKey = createHash("sha256").update(JSON.stringify([
    profile.id, access.id, access.role, access.scope, context.churchId, context.congregationId,
    Object.entries(context.capabilities).sort(),
    Object.entries(t).sort(([a], [b]) => a.localeCompare(b)),
    attendanceRevision,
    receipts.toSorted(byId).map(r => [r.id, r.receipt_number, r.revision, r.receipt_status]),
    documents.toSorted(byId).map(d => [d.id, d.file_name]),
    revisions.toSorted(byId).map(r => [r.id, r.revision, r.created_by]),
    [...names].sort(([a], [b]) => a.localeCompare(b)),
  ])).digest("hex");
  return { names, reviewKey };
}

function complete(rows: { id: string }[], total: { count: number }[]) {
  return total.length === 1 && total[0].count === rows.length &&
    new Set(rows.map(row => row.id)).size === rows.length;
}

// Counts use the same predicates as their sibling collections. A response cap
// must result in a paginated read, never in a false "unchanged" decision.
export async function readFinanceReviewKey(context: FinanceContext, id: string): Promise<string | null> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  z.uuid().parse(id);
  const client = await createClient();
  const query = client.from("financial_transactions").select(`${transactionFields},
    documents:financial_documents!finance_document_tx_fk(id,file_name),
    documentCount:financial_documents!finance_document_tx_fk(count),
    revisions:financial_transaction_revisions!financial_transaction_revisions_church_id_transaction_id_fkey(id,revision,created_by),
    revisionCount:financial_transaction_revisions!financial_transaction_revisions_church_id_transaction_id_fkey(count),
    receipts:financial_receipts!finance_receipt_transaction(id,receipt_number,revision,receipt_status),
    receiptCount:financial_receipts!finance_receipt_transaction(count),
    attendance:financial_attendances!finance_tx_attendance(
      revision,
      receipts:financial_receipts!finance_receipt_attendance(id,receipt_number,revision,receipt_status),
      receiptCount:financial_receipts!finance_receipt_attendance(count)
    )`)
    .eq("church_id", context.churchId)
    .eq("congregation_id", context.congregationId)
    .eq("id", id)
    .is("deleted_at", null)
    .eq("documents.status", "ACTIVE")
    .eq("documentCount.status", "ACTIVE");
  for (const path of [
    "documents", "documentCount", "revisions", "revisionCount", "receipts",
    "receiptCount", "attendance", "attendance.receipts", "attendance.receiptCount",
  ]) {
    query.eq(`${path}.church_id`, context.churchId)
      .eq(`${path}.congregation_id`, context.congregationId)
      .is(`${path}.deleted_at`, null);
  }
  const { data, error } = await query.maybeSingle();
  if (error) throwFinanceDatabaseError(error);
  if (!data) throw new Error("FORBIDDEN");
  const parsed = projection.safeParse(data);
  if (!parsed.success) return null;
  const { documents, documentCount, revisions, revisionCount, attendance, receipts, receiptCount, ...t } = parsed.data;
  if (Boolean(t.attendance_id) !== Boolean(attendance)) return null;
  const group = attendance ?? { receipts, receiptCount };
  if (!complete(documents, documentCount) || !complete(group.receipts, group.receiptCount) ||
      !complete(revisions, revisionCount) || revisions.length < t.revision - 1 || revisions.length > t.revision ||
      revisions.toSorted((a, b) => b.revision - a.revision).some((r, i) => r.revision !== t.revision - i))
    return null;
  const result = await financeReview(context, t, group.receipts, documents, revisions, attendance?.revision ?? null);
  return result.reviewKey;
}
