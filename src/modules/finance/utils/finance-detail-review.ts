import type { FinanceTransactionDetail, FinanceTransactionRow } from "../types/finance-query.types";

export function isCurrentDetail(
  next: FinanceTransactionDetail,
  known: FinanceTransactionRow & Partial<Pick<FinanceTransactionDetail, "attendanceRevision">>,
) {
  if (next.id !== known.id || next.revision < known.revision) return false;
  if (next.revision === known.revision && next.status !== known.status) return false;
  if (known.status === "CANCELLED" && next.status !== known.status) return false;
  if (next.attendanceId === known.attendanceId && known.attendanceRevision != null)
    return next.attendanceRevision != null && next.attendanceRevision >= known.attendanceRevision;
  return next.revision > known.revision || next.attendanceId === known.attendanceId;
}

export function chooseDetailReview(
  current: FinanceTransactionDetail | null,
  row: FinanceTransactionRow | undefined,
  delivered: FinanceTransactionDetail | null,
): "skip" | "apply" | "check" | "load" {
  if (!current) return "skip";
  if (delivered?.id === current.id)
    return isCurrentDetail(delivered, current) && (!row || isCurrentDetail(delivered, row)) ? "apply" : "load";
  return current.reviewKey && row?.id === current.id &&
    row.revision === current.revision && row.status === current.status ? "check" : "load";
}
