"use server";
import { unstable_rethrow } from "next/navigation";
import { PERMISSIONS } from "@/modules/auth/constants/permissions";
import { requireFinanceContext } from "../services/finance-access.service";
import { getFinanceTransaction } from "../services/finance-query.service";
import { financeFailure } from "../utils/finance-errors";
import type { FinanceActionResult } from "../types/finance.types";
import type { FinanceTransactionDetail, FinanceTransactionReview } from "../types/finance-query.types";
import { readFinanceReviewKey } from "../services/finance-transaction-review.service";
import { financeReviewSchema } from "../validations/finance-query.schemas";
export async function getFinanceTransactionAction(
  unit: string,
  id: string,
): Promise<FinanceActionResult<FinanceTransactionDetail>> {
  try {
    const context = await requireFinanceContext({
      congregationId: unit,
      permission: PERMISSIONS.financeView,
    });
    return { ok: true, data: await getFinanceTransaction(context, id) };
  } catch (e) {
    unstable_rethrow(e);
    return financeFailure(e);
  }
}

export async function reviewFinanceTransactionAction(
  unit: string, id: string, reviewKey: string,
): Promise<FinanceActionResult<FinanceTransactionReview>> {
  try {
    const input = financeReviewSchema.parse({ unit, id, reviewKey });
    const context = await requireFinanceContext({
      congregationId: input.unit,
      permission: PERMISSIONS.financeView,
    });
    if (await readFinanceReviewKey(context, input.id) === input.reviewKey)
      return { ok: true, data: { kind: "unchanged" } };
    const detail = await getFinanceTransaction(context, input.id);
    return { ok: true, data: { kind: "updated", detail } };
  } catch (e) {
    unstable_rethrow(e);
    return financeFailure(e);
  }
}
