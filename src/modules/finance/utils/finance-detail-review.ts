import type { FinanceTransactionDetail, FinanceTransactionRow } from "../types/finance-query.types";

export function chooseDetailReview(
  current: FinanceTransactionDetail | null,
  row: FinanceTransactionRow | undefined,
  delivered: FinanceTransactionDetail | null,
): "skip" | "apply" | "check" | "load" {
  if (!current) return "skip";
  if (delivered?.id === current.id) return "apply";
  return current.reviewKey && row?.id === current.id &&
    row.revision === current.revision && row.status === current.status ? "check" : "load";
}
