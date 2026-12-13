import "server-only";
import { readFinanceRows } from "./finance-rows";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { FinanceContext } from "../types/finance.types";
import type {
  FinanceOverview,
  FinanceTransactionPage,
  FinanceTransactionDetail,
} from "../types/finance-query.types";
import { financeFiltersSchema } from "../validations/finance-query.schemas";
import { monthSchema } from "../validations/finance-catalog.schemas";
import { decimalToCents } from "../utils/finance-money";
import { throwFinanceDatabaseError } from "../utils/finance-errors";
import { financeQueryRange } from "../utils/finance-period";
const value = z.int();
const text = z.string().nullable();
const direction = z.enum(["INCOME", "EXPENSE"]);
const overviewSchema = z.object({
  openingCents: value, openingMovementCents: value, incomeCents: value, expenseCents: value,
  adjustmentCents: value, closingCents: value,
  dailySeries: z.array(z.object({ date: z.iso.date(), incomeCents: value, expenseCents: value })),
  categorySeries: z.array(z.object({ id: z.uuid(), name: z.string(), direction, amountCents: value })),
});
const pageSchema = z.object({
  totalCount: value.nonnegative(), filteredIncomeCents: value, filteredExpenseCents: value,
  page: value.positive(), pageCount: value.positive(),
  items: z.array(z.object({
    id: z.uuid(), date: z.iso.date(), direction, amountCents: value, status: z.string(),
    revision: value.positive(), personName: text, beneficiaryName: text,
    contributorCongregationId: z.uuid().nullable().optional(), contributorKind: text.optional(),
    categoryName: text, departmentName: text, classificationName: text, description: text,
    documentNumber: text, attendanceId: z.uuid().nullable(), cashboxId: z.uuid(), paymentMethodId: z.uuid(),
  })).max(20),
});

export async function getFinanceOverview(
  context: FinanceContext,
  input: { month: string },
): Promise<FinanceOverview> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  const month = monthSchema.parse(input.month),
    c = await createClient();
  const { data, error } = await c.rpc("get_finance_overview", {
    p_church_id: context.churchId,
    p_unit: context.congregationId,
    p_month: month,
  });
  if (error) throwFinanceDatabaseError(error);
  const parsed = overviewSchema.safeParse(data);
  if (!parsed.success) throw new Error("UNAVAILABLE");
  return parsed.data;
}
export async function listFinanceTransactions(
  context: FinanceContext,
  input: unknown,
): Promise<FinanceTransactionPage> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  const filters = financeFiltersSchema.parse(input),
    c = await createClient();
  const { data, error } = await c.rpc("list_finance_transactions", {
    p_church_id: context.churchId,
    p_unit: context.congregationId,
    p_filters: filters,
  });
  if (error) throwFinanceDatabaseError(error);
  const response = z.object({
    dateFrom: z.string().optional(), dateTo: z.string().optional(), contributorCongregationId: text.optional(),
  }).safeParse(data);
  if (!response.success) throw new Error("UNAVAILABLE");
  const result = response.data;
  // An older database ignores unknown JSON filters. Never present its monthly
  // results as if they belonged to a requested cross-month interval.
  if (filters.dateFrom && (result.dateFrom !== filters.dateFrom || result.dateTo !== filters.dateTo))
    throw new Error("FINANCE_DATE_RANGE_UNAVAILABLE");
  if (filters.contributorCongregationId &&
    result.contributorCongregationId !== filters.contributorCongregationId)
    throw new Error("CONFIGURATION_REQUIRED");
  const parsed = pageSchema.safeParse(data);
  if (!parsed.success) throw new Error("UNAVAILABLE");
  const { page, pageCount, totalCount, items } = parsed.data;
  if (page !== filters.page || pageCount !== Math.max(1, Math.ceil(totalCount / 20)) ||
      items.length !== Math.max(0, Math.min(20, totalCount - (page - 1) * 20)) ||
      new Set(items.map(item => item.id)).size !== items.length) throw new Error("UNAVAILABLE");
  return { ...parsed.data, ...result };
}
export async function getFinanceTransaction(
  context: FinanceContext,
  id: string,
): Promise<FinanceTransactionDetail> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  z.uuid().parse(id);
  const c = await createClient();
  const { data: t, error } = await c
    .from("financial_transactions")
    .select(
      "id,created_by,created_at,transaction_date,reference_month,reference_year,transaction_type,amount,status,revision,person_name,beneficiary_name,category_name,department_name,classification_name,description,document_number,attendance_id,cashbox_id,payment_method_id,member_id,contributor_kind,contributor_congregation_id,category_id,department_id,tithe_classification_id,notes,payment_reference",
    )
    .eq("church_id", context.churchId)
    .eq("congregation_id", context.congregationId)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throwFinanceDatabaseError(error);
  if (!t) throw new Error("FORBIDDEN");
  const receiptsForItem = (from: number, to: number) => {
    let receiptQuery = c
      .from("financial_receipts")
      .select("id,receipt_number,revision,receipt_status", { count: "exact" })
      .eq("church_id", context.churchId)
      .eq("congregation_id", context.congregationId)
      .is("deleted_at", null);
    receiptQuery = t.attendance_id
      ? receiptQuery.eq("attendance_id", t.attendance_id)
      : receiptQuery.eq("financial_transaction_id", id);
    return receiptQuery.order("revision", { ascending: false }).order("id").range(from, to);
  };
  const [receipts, documents, revisions, attendance] = await Promise.all([
    readFinanceRows(receiptsForItem, row => row.id),
    readFinanceRows((from, to) => c
      .from("financial_documents")
      .select("id,file_name", { count: "exact" })
      .eq("church_id", context.churchId)
      .eq("congregation_id", context.congregationId)
      .eq("financial_transaction_id", id)
      .eq("status", "ACTIVE")
      .is("deleted_at", null)
      .order("id").range(from, to), row => row.id),
    readFinanceRows((from, to) => c
      .from("financial_transaction_revisions")
      .select("revision,reason,created_by,created_at,previous_values,new_values", { count: "exact" })
      .eq("church_id", context.churchId)
      .eq("congregation_id", context.congregationId)
      .eq("transaction_id", id)
      .is("deleted_at", null)
      .order("revision", { ascending: false }).order("id").range(from, to), row => row.revision),
    t.attendance_id
      ? c
          .from("financial_attendances")
          .select("revision")
          .eq("church_id", context.churchId)
          .eq("congregation_id", context.congregationId)
          .eq("id", t.attendance_id)
          .is("deleted_at", null)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (attendance.error) throwFinanceDatabaseError(attendance.error);
  // Legacy records can lack a creation event. A missing later revision or a
  // concurrent edit must never look like a complete transaction history.
  if (revisions.length < t.revision - 1 || revisions.length > t.revision ||
      revisions.some((row, index) => row.revision !== t.revision - index))
    throw new Error("UNAVAILABLE");
  const amount = (value: unknown) => {
    if (
      !value ||
      typeof value !== "object" ||
      !("amount" in value) ||
      value.amount === null
    )
      return null;
    return decimalToCents(String(value.amount));
  };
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
  const events: FinanceTransactionDetail["history"] = revisions.map((revision) => {
    const snapshot = revision.new_values;
    const cancelled = snapshot && typeof snapshot === "object" && "status" in snapshot && snapshot.status === "CANCELLED";
    const actorId = revision.created_by ?? (revision.revision === 1 ? t.created_by : null);
    return {
      revision: revision.revision,
      action: revision.revision === 1 ? "CREATED" : cancelled ? "CANCELLED" : "UPDATED",
      actorName: actorId ? names.get(actorId) ?? null : null,
      createdAt: revision.created_at,
      reason: revision.reason,
      beforeAmountCents: amount(revision.previous_values),
      afterAmountCents: amount(snapshot),
    };
  });
  if (!events.some((event) => event.revision === 1)) {
    events.push({
      revision: 1, action: "CREATED",
      actorName: t.created_by ? names.get(t.created_by) ?? null : null,
      createdAt: t.created_at, reason: null,
      beforeAmountCents: null, afterAmountCents: null,
    });
  }
  return {
    id: t.id,
    date: t.transaction_date,
    referenceMonth: t.reference_year !== null && t.reference_month !== null
      ? `${t.reference_year}-${String(t.reference_month).padStart(2, "0")}`
      : t.transaction_date.slice(0, 7),
    direction: t.transaction_type as "INCOME" | "EXPENSE",
    amountCents: decimalToCents(t.amount),
    status: t.status,
    revision: t.revision,
    personName: t.person_name,
    beneficiaryName: t.beneficiary_name,
    categoryName: t.category_name,
    departmentName: t.department_name,
    classificationName: t.classification_name,
    description: t.description,
    documentNumber: t.document_number,
    attendanceId: t.attendance_id,
    cashboxId: t.cashbox_id ?? "",
    paymentMethodId: t.payment_method_id ?? "",
    memberId: t.member_id,
    contributorKind: t.contributor_kind,
    contributorCongregationId: t.contributor_congregation_id,
    categoryId: t.category_id,
    departmentId: t.department_id ?? "",
    titheClassificationId: t.tithe_classification_id,
    notes: t.notes,
    paymentReference: t.payment_reference,
    attendanceRevision: attendance.data?.revision ?? null,
    receipts: receipts.map((r) => ({
      id: r.id,
      number: r.receipt_number,
      revision: r.revision,
      status: r.receipt_status,
    })),
    documents: documents.map((d) => ({
      id: d.id,
      name: d.file_name,
    })),
    history: events,
  };
}
export async function listFinanceTransfers(
  context: FinanceContext,
  month: string,
  page = 1,
  dates: { dateFrom?: string; dateTo?: string } = {},
) {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  monthSchema.parse(month);
  if (!Number.isSafeInteger(page) || page < 1) throw new Error("INVALID_INPUT");
  const c = await createClient();
  const { start, end } = financeQueryRange({ month, ...dates });
  const { data, error, count } = await c
    .from("financial_transfers")
    .select(
      "id,transaction_date,source_cashbox_id,target_cashbox_id,amount,description,revision,status",
      { count: "exact" },
    )
    .eq("church_id", context.churchId)
    .eq("congregation_id", context.congregationId)
    .is("deleted_at", null)
    .gte("transaction_date", start)
    .lt("transaction_date", end)
    .order("transaction_date", { ascending: false })
    .order("id", { ascending: false })
    .range((page - 1) * 20, page * 20 - 1);
  if (error) throwFinanceDatabaseError(error);
  if (count === null || !data || data.length !== Math.max(0, Math.min(20, count - (page - 1) * 20)))
    throw new Error("UNAVAILABLE");
  return {
    page,
    pageCount: Math.max(1, Math.ceil(count / 20)),
    items: (data ?? []).map((t) => ({
      id: t.id,
      date: t.transaction_date,
      sourceCashboxId: t.source_cashbox_id,
      targetCashboxId: t.target_cashbox_id,
      amountCents: decimalToCents(t.amount),
      description: t.description,
      revision: t.revision,
      status: t.status,
    })),
  };
}
