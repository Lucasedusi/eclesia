import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { listFinanceUnits } from "@/modules/finance/services/finance-access.service";
import { memberFinanceFiltersSchema } from "../validations/member-finance.schemas";
import {
  MemberFinanceError,
  type MemberFinancialData,
  type MemberFinancialPage,
} from "../types/member-finance.types";
import { formatDateOnly } from "../utils/member-formatters";

type Row = Record<string, unknown>;
const first = (value: unknown): Row =>
  ((Array.isArray(value) ? value[0] : value) as Row) ?? {};

async function requireFinancialMember(context: AuthContext, memberId: string, input: unknown) {
  if (
    ![PERMISSIONS.financeView, PERMISSIONS.membersViewBasic].every((p) =>
      context.permissions.includes(p),
    )
  )
    throw new MemberFinanceError("FORBIDDEN");
  z.uuid().parse(memberId);
  const filters = memberFinanceFiltersSchema.parse(input);
  const c = await createClient();
  let memberQuery = c
    .from("members")
    .select(
      "id,full_name,member_code,congregation_id,congregation:congregations!members_congregation_id_fkey(region_id,name)",
    )
    .eq("church_id", context.church.id)
    .eq("id", memberId);
  if (!context.permissions.includes(PERMISSIONS.membersRestore))
    memberQuery = memberQuery.is("deleted_at", null);
  const { data: member, error } = await memberQuery.maybeSingle();
  if (error) throw new MemberFinanceError("UNAVAILABLE");
  if (!member) throw new MemberFinanceError("NOT_FOUND");
  const scope = context.access.scope;
  if (
    (scope === "CONGREGATION" &&
      (!context.access.congregationId ||
        member.congregation_id !== context.access.congregationId)) ||
    (scope === "REGION" &&
      (!context.access.regionId ||
        first(member.congregation).region_id !== context.access.regionId))
  )
    throw new MemberFinanceError("NOT_FOUND");
  if (scope === "MINISTRY") {
    if (
      !context.access.ministryId ||
      !context.permissions.includes(PERMISSIONS.ministriesView)
    )
      throw new MemberFinanceError("NOT_FOUND");
    const membership = await c
      .from("member_ministries")
      .select("member_id")
      .eq("church_id", context.church.id)
      .eq("member_id", memberId)
      .eq("ministry_id", context.access.ministryId)
      .eq("status", "ACTIVE")
      .is("deleted_at", null)
      .maybeSingle();
    if (membership.error) throw new MemberFinanceError("UNAVAILABLE");
    if (!membership.data) throw new MemberFinanceError("NOT_FOUND");
  }
  return { c, member, filters };
}

function describePeriod({ dateFrom, dateTo }: { dateFrom: string; dateTo: string }) {
  if (dateFrom && dateTo) return `${formatDateOnly(dateFrom)} a ${formatDateOnly(dateTo)}`;
  if (dateFrom) return `A partir de ${formatDateOnly(dateFrom)}`;
  if (dateTo) return `Até ${formatDateOnly(dateTo)}`;
  return "Todo o período";
}

const cents = z.int().nonnegative();
const pageSchema = z.object({
  churchId: z.uuid(),
  memberId: z.uuid(),
  page: z.int().positive(),
  total: z.int().min(0).max(10000),
  categories: z.array(z.object({ id: z.uuid(), name: z.string() })).max(10000),
  summary: z.object({
    incomeCents: cents, expenseCents: cents, cancelledCents: cents, pendingCents: cents,
  }),
  items: z.array(z.object({
    id: z.uuid(),
    transactionNumber: z.string().nullable(),
    transactionType: z.enum(["INCOME", "EXPENSE"]),
    transactionDate: z.iso.date(),
    description: z.string().nullable(),
    status: z.enum(["DRAFT", "CONFIRMED", "CANCELLED", "REVERSED"]),
    amountCents: cents,
    category: z.string(),
    paymentMethod: z.string().nullable(),
  })).max(20),
});

// Screen reads are bounded. Downloads and thermal statements still use the full dataset.
export async function loadMemberFinancePage(
  context: AuthContext, memberId: string, page: number, input: unknown, incomeOnly: boolean,
): Promise<MemberFinancialPage> {
  const { c, filters } = await requireFinancialMember(context, memberId, input);
  const requested = Number.isSafeInteger(page) ? Math.max(1, Math.min(page, 500)) : 1;
  const { data, error } = await c.rpc("get_member_finance_page", {
    p_church_id: context.church.id,
    p_member_id: memberId,
    p_page: requested,
    p_filters: filters,
    p_income_only: incomeOnly,
  });
  if (error) {
    const code = error.message;
    throw new MemberFinanceError(
      code === "TOO_LARGE" || code === "NOT_FOUND" || code === "FORBIDDEN" ? code : "UNAVAILABLE",
    );
  }

  const parsed = pageSchema.safeParse(data);
  if (!parsed.success) throw new MemberFinanceError("UNAVAILABLE");
  const result = parsed.data;
  const { items, categories, summary, total } = result;
  const pageCount = Math.ceil(total / 20);
  const expectedPage = Math.min(requested, pageCount || 1);
  const category = categories.find((item) => item.id === filters.categoryId)?.name ?? null;
  if (
    result.churchId !== context.church.id ||
    result.memberId !== memberId ||
    result.page !== expectedPage ||
    items.length !== Math.min(20, total - (expectedPage - 1) * 20) ||
    new Set(items.map((item) => item.id)).size !== items.length ||
    new Set(categories.map((item) => item.id)).size !== categories.length ||
    (filters.categoryId && category === null) ||
    (incomeOnly && summary.expenseCents !== 0) ||
    items.some((item) =>
      (incomeOnly && item.transactionType !== "INCOME") ||
      (filters.dateFrom && item.transactionDate < filters.dateFrom) ||
      (filters.dateTo && item.transactionDate > filters.dateTo),
    )
  ) throw new MemberFinanceError("UNAVAILABLE");

  return {
    items: items.map(({ amountCents, ...item }) => ({ ...item, amount: amountCents / 100 })),
    total, page: result.page, pageCount, summary, category, categories,
    period: describePeriod(filters),
  };
}

const exportSchema = pageSchema.pick({ churchId: true, memberId: true, total: true }).extend({
  categoryId: z.uuid().nullable(),
  category: z.string().nullable(),
  items: z.array(pageSchema.shape.items.element.extend({
    unitId: z.uuid(),
    categoryId: z.uuid().nullable(),
  })).max(10000),
});

export async function loadMemberFinancialData(
  context: AuthContext,
  memberId: string,
  input: unknown,
  options: { incomeOnly?: boolean; confirmedIncomeOnly?: boolean } = {},
): Promise<MemberFinancialData> {
  const incomeOnly = options.incomeOnly || options.confirmedIncomeOnly;
  const { c, member, filters } = await requireFinancialMember(context, memberId, input);
  const units = (await listFinanceUnits(context))
    .filter((u) => u.capabilities?.view)
    .map((u) => u.id);
  const result: MemberFinancialData = {
    member: {
      id: member.id,
      name: member.full_name,
      code: member.member_code ?? "",
      congregationName: (first(member.congregation).name as string) || null,
    },
    items: [],
    category: null,
    summary: {
      incomeCents: 0,
      expenseCents: 0,
      cancelledCents: 0,
      pendingCents: 0,
    },
    period: describePeriod(filters),
  };
  if (!units.length) {
    if (filters.categoryId) throw new MemberFinanceError("NOT_FOUND");
    return result;
  }
  // A concurrent correction can change values without changing the row count.
  // Read all movements and their labels in one PostgreSQL statement snapshot.
  const { data, error } = await c.rpc("get_member_finance_export", {
    p_church_id: context.church.id,
    p_member_id: memberId,
    p_filters: filters,
    p_income_only: Boolean(incomeOnly),
    p_confirmed_only: Boolean(options.confirmedIncomeOnly),
  });
  if (error) {
    const code = error.message;
    throw new MemberFinanceError(
      code === "TOO_LARGE" || code === "NOT_FOUND" || code === "FORBIDDEN" ? code : "UNAVAILABLE",
    );
  }
  const parsed = exportSchema.safeParse(data);
  if (!parsed.success) throw new MemberFinanceError("UNAVAILABLE");
  const snapshot = parsed.data;
  if (
    snapshot.churchId !== context.church.id || snapshot.memberId !== memberId ||
    snapshot.total !== snapshot.items.length ||
    snapshot.categoryId !== (filters.categoryId || null) ||
    (snapshot.category === null) !== (snapshot.categoryId === null)
  ) throw new MemberFinanceError("UNAVAILABLE");
  result.category = snapshot.category;
  const authorizedUnits = new Set(units);
  const seen = new Set<string>();
  for (const { unitId, categoryId, amountCents, ...item } of snapshot.items) {
    if (
      seen.has(item.id) || !authorizedUnits.has(unitId) ||
      (filters.categoryId && categoryId !== filters.categoryId) ||
      (incomeOnly && item.transactionType !== "INCOME") ||
      (options.confirmedIncomeOnly && item.status !== "CONFIRMED") ||
      (filters.dateFrom && item.transactionDate < filters.dateFrom) ||
      (filters.dateTo && item.transactionDate > filters.dateTo)
    ) throw new MemberFinanceError("UNAVAILABLE");
    seen.add(item.id);
    const key = item.status === "CANCELLED" ? "cancelledCents"
      : item.status !== "CONFIRMED" ? "pendingCents"
      : item.transactionType === "INCOME" ? "incomeCents" : "expenseCents";
    result.summary[key] += amountCents;
    if (!Number.isSafeInteger(result.summary[key])) throw new MemberFinanceError("UNAVAILABLE");
    result.items.push({ ...item, amount: amountCents / 100 });
  }
  return result;
}
