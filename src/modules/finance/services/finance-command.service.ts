import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FinanceContext } from "../types/finance.types";
import type {
  FinanceCommand,
  FinanceMutationResult,
} from "../types/finance-command.types";
import { manualFinanceCommandSchema } from "../validations/finance-command.schemas";
import { throwFinanceDatabaseError } from "../utils/finance-errors";

const confirmationSchema = z.object({
  operationId: z.uuid(),
  transactionIds: z.array(z.uuid()),
  attendanceId: z.uuid().nullable(),
  transferId: z.uuid().nullable(),
  receiptId: z.uuid().nullable(),
  revision: z.number().int().positive(),
  replayed: z.boolean(),
});

export async function executeFinanceCommand(
  context: FinanceContext,
  input: FinanceCommand,
): Promise<FinanceMutationResult> {
  const command = manualFinanceCommandSchema.parse(input);
  if (command.congregationId !== context.congregationId)
    throw new Error("FORBIDDEN");
  const c = await createClient();
  const { data, error } = await c.rpc("execute_finance_command", {
    p_church_id: context.churchId,
    p_payload: command,
  });
  if (error) throwFinanceDatabaseError(error);
  // Uma resposta incompleta pode ter vindo depois do commit. Preserve a chave para conferir.
  const result = confirmationSchema.safeParse(data);
  if (!result.success) throw new Error("UNAVAILABLE");
  return result.data;
}
