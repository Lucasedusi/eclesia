import "server-only";
import { randomUUID } from "node:crypto";
import { loadFinanceReportIdentity } from "./finance-report.service";
import { readFinanceRows } from "./finance-rows";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import type { FinanceContext } from "../types/finance.types";
import type {
  StatementRuleSet,
  StatementVersionDTO,
  StatementListItem,
  StatementReportDocument,
} from "../types/finance-statement.types";
import {
  storedStatementRuleSchema,
  statementRulesSchema,
  copyStatementRulesSchema,
  generateStatementSchema,
  statementReportProjection,
} from "../validations/finance-statement.schemas";
import { throwFinanceDatabaseError } from "../utils/finance-errors";
export async function saveStatementRules(
  context: FinanceContext,
  input: z.infer<typeof statementRulesSchema>,
): Promise<{ ruleSetId: string; revision: number }> {
  const value = statementRulesSchema.parse(input);
  if (
    !context.capabilities.manageSettings ||
    value.congregationId !== context.congregationId
  )
    throw new Error("FORBIDDEN");
  const c = await createClient();
  const { data, error } = await c.rpc("save_finance_statement_rules", {
    p_church_id: context.churchId,
    p_payload: value,
  });
  if (error) throwFinanceDatabaseError(error);
  return data as { ruleSetId: string; revision: number };
}
export async function copyStatementRules(
  context: FinanceContext,
  input: z.infer<typeof copyStatementRulesSchema>,
): Promise<{ ruleSetId: string; revision: number }> {
  const value = copyStatementRulesSchema.parse(input);
  if (
    !context.capabilities.manageSettings ||
    value.toCongregationId !== context.congregationId
  )
    throw new Error("FORBIDDEN");
  const c = await createClient();
  const { data, error } = await c.rpc("copy_finance_statement_rules", {
    p_church_id: context.churchId,
    p_from: value.fromCongregationId,
    p_to: context.congregationId,
    p_month: value.effectiveMonth,
    p_reason: value.retroactiveReason ?? null,
  });
  if (error) throwFinanceDatabaseError(error);
  return data as { ruleSetId: string; revision: number };
}
export async function generateStatement(
  context: FinanceContext,
  input: { month: string; operationKey: string },
): Promise<StatementVersionDTO> {
  const value = generateStatementSchema.parse({
    ...input,
    congregationId: context.congregationId,
  });
  if (!context.capabilities.generateStatement) throw new Error("FORBIDDEN");
  const c = await createClient();
  const { data, error } = await c.rpc("generate_finance_statement", {
    p_church_id: context.churchId,
    p_unit: context.congregationId,
    p_month: value.month,
    p_operation_key: value.operationKey,
  });
  if (error) throwFinanceDatabaseError(error);
  return data as StatementVersionDTO;
}
export async function getStatementVersion(
  context: FinanceContext,
  versionId: string,
): Promise<StatementVersionDTO> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  const id = z.uuid().parse(versionId);
  const c = await createClient();
  const existing = await c
    .from("report_delivery_versions")
    .select("id")
    .eq("church_id", context.churchId)
    .eq("congregation_id", context.congregationId)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (existing.error) throwFinanceDatabaseError(existing.error);
  if (!existing.data) throw new Error("FORBIDDEN");
  const { data, error } = await c.rpc("get_finance_statement", {
    p_church_id: context.churchId,
    p_version_id: id,
  });
  if (error) throwFinanceDatabaseError(error);
  return data as StatementVersionDTO;
}

export async function getFinanceStatementReport(
  context: FinanceContext,
  versionId: string,
): Promise<StatementReportDocument> {
  const result = statementReportProjection.safeParse(
    await getStatementVersion(context, versionId),
  );
  if (!result.success || result.data.id !== versionId) throw new Error("UNAVAILABLE");
  const statement = result.data;
  // Check for a newer version without rebuilding the full history for the month.
  const client = await createClient();
  const [identity, newer] = await Promise.all([
    loadFinanceReportIdentity(context, { congregationName: statement.congregationName }),
    client.from("report_delivery_versions")
      .select("id")
      .eq("church_id", context.churchId)
      .eq("congregation_id", context.congregationId)
      .eq("month", `${statement.month}-01`)
      .gt("revision", statement.revision)
      .is("deleted_at", null)
      .limit(1)
      .maybeSingle(),
  ]);
  if (newer.error) throwFinanceDatabaseError(newer.error);
  return {
    ...identity,
    ...statement,
    type: "STATEMENT",
    superseded: Boolean(newer.data),
    emissionId: randomUUID(),
    generatedAt: new Date().toISOString(),
  };
}

export async function listStatementRules(
  context: FinanceContext,
): Promise<StatementRuleSet[]> {
  const c = await createClient();
  const data = await readFinanceRows((from, to) => c.from("report_delivery_rule_sets")
    .select("id,effective_month,revision,items", { count: "exact" })
    .eq("church_id", context.churchId)
    .eq("congregation_id", context.congregationId)
    .is("deleted_at", null)
    .order("effective_month", { ascending: false })
    .order("revision", { ascending: false })
      .order("id").range(from, to), row => row.id);
  const itemsSchema = z.array(storedStatementRuleSchema);
  return data.map(v => {
    const items = itemsSchema.safeParse(v.items);
    if (!items.success) throw new Error("UNAVAILABLE");
    return { id: v.id, effectiveMonth: v.effective_month.slice(0, 7), revision: v.revision, items: items.data };
  });
}
export async function listStatements(
  context: FinanceContext,
  input: { month: string },
): Promise<StatementListItem[]> {
  if (!context.capabilities.view) throw new Error("FORBIDDEN");
  generateStatementSchema.shape.month.parse(input.month);
  const c = await createClient();
  const { data, error } = await c.rpc("list_finance_statements", {
    p_church_id: context.churchId,
    p_unit: context.congregationId,
    p_month: input.month,
  });
  if (error) throwFinanceDatabaseError(error);
  return data as StatementListItem[];
}

export async function latestStatementMonth(
  context: FinanceContext,
): Promise<string | null> {
  if (!context.capabilities.manageSettings) throw new Error("FORBIDDEN");
  const client = await createClient();
  const { data, error } = await client
    .from("report_delivery_versions")
    .select("month")
    .eq("church_id", context.churchId)
    .eq("congregation_id", context.congregationId)
    .is("deleted_at", null)
    .order("month", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throwFinanceDatabaseError(error);
  return data?.month.slice(0, 7) ?? null;
}
