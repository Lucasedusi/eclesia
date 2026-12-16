import type { FinanceFilters } from "../validations/finance-query.schemas";

export function advancedValues(filters: Partial<FinanceFilters>) {
  return {
    status: filters.status ?? "ALL",
    titheClassificationId: filters.titheClassificationId ?? "",
    departmentId: filters.departmentId ?? "",
    categoryId: filters.categoryId ?? "",
    cashboxId: filters.cashboxId ?? "",
    paymentMethodId: filters.paymentMethodId ?? "",
    memberId: filters.memberId ?? "",
  };
}

export type AdvancedValues = ReturnType<typeof advancedValues>;

export function countAdvanced(values: AdvancedValues) {
  return Object.values(values).filter(value => value && value !== "ALL").length;
}

export function applyAdvanced(data: FormData, values: AdvancedValues) {
  for (const [key, value] of Object.entries(values)) {
    if (!value || value === "ALL") data.delete(key);
    else data.set(key, value);
  }
}
