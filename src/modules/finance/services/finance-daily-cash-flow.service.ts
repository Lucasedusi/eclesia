import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireAccessContext } from "@/modules/auth/services/access-context.service";
import { hasInformativeReportRole } from "../utils/finance-report-access";
import { todayLocal } from "../utils/finance-period";
import { throwFinanceDatabaseError } from "../utils/finance-errors";
import { dailyCashFlowPage, dailyCashFlowQuery } from "../validations/finance-daily-cash-flow.schemas";

export async function requireDailyCashFlowContext() {
  const auth = await requireAccessContext(PERMISSIONS.financeView);
  if (!hasInformativeReportRole(auth)) throw new Error("FORBIDDEN");
  return auth;
}

export async function getDailyCashFlow(params: Record<string, string | string[] | undefined>) {
  const auth = await requireDailyCashFlowContext();
  const today = todayLocal();
  const filters = dailyCashFlowQuery.parse({ ...params, date: params.date ?? today });
  const client = await createClient();
  // The RPC resolves the active headquarters and verifies report, unit and box access.
  // The layout still loads the selector. Day and filter changes need no unit list.
  const { data, error } = await client.rpc("get_finance_daily_cash_flow", {
    p_church_id: auth.church.id,
    p_filters: filters,
  });
  if (error?.message === "REPORT_RECONCILIATION_REQUIRED") throw new Error("REPORT_RECONCILIATION_REQUIRED");
  if (error) throwFinanceDatabaseError(error);
  const result = dailyCashFlowPage.safeParse(data);
  if (!result.success || result.data.date !== filters.date || result.data.box !== (filters.box ?? null))
    throw new Error("UNAVAILABLE");
  const { items, page, total, cashboxes } = result.data;
  if (page !== Math.min(filters.page, Math.max(1, Math.ceil(total / 20))) ||
    items.length !== Math.min(20, total - (page - 1) * 20) ||
    (filters.box && !cashboxes.some((box) => box.id === filters.box)) ||
    (filters.direction !== "ALL" && items.some((item) => item.kind !== filters.direction)))
    throw new Error("UNAVAILABLE");
  return { data: result.data, filters, today };
}
