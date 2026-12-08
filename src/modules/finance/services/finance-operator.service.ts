import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FinanceContext } from "../types/finance.types";
import { throwFinanceDatabaseError } from "../utils/finance-errors";
export const operatorAssignmentSchema = z
  .object({
    congregationId: z.uuid(),
    accessId: z.uuid(),
    operatingUnit: z.uuid().nullable(),
  })
  .strict();
export async function assignFinanceOperator(
  context: FinanceContext,
  input: unknown,
) {
  if (!context.capabilities.manageSettings) throw new Error("FORBIDDEN");
  const value = operatorAssignmentSchema.parse(input);
  if (value.congregationId !== context.congregationId)
    throw new Error("FORBIDDEN");
  const client = await createClient();
  const { error } = await client.rpc("assign_finance_operator", {
    p_church_id: context.churchId,
    p_unit: context.congregationId,
    p_access_id: value.accessId,
    p_operating_unit: value.operatingUnit!,
  });
  if (error) throwFinanceDatabaseError(error);
}
