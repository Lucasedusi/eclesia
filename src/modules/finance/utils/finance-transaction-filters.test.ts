import { describe, expect, it } from "vitest";
import { advancedValues, applyAdvanced, countAdvanced } from "./finance-transaction-filters";

const filters = {
  month: "2026-10", direction: "INCOME", search: "Oferta", page: 3, status: "CONFIRMED",
  categoryId: "cat", memberId: "member", dateFrom: "2026-10-02", dateTo: "2026-10-26",
} as const;

describe("mobile transaction filters", () => {
  it("collects changes in a draft and preserves the previous filters until Apply", () => {
    const draft = advancedValues(filters);
    draft.status = "CANCELLED";
    draft.categoryId = "";
    draft.cashboxId = "box";
    expect(advancedValues(filters)).toMatchObject({ status: "CONFIRMED", categoryId: "cat" });
    expect(countAdvanced(draft)).toBe(3);
    const data = new FormData();
    data.set("direction", filters.direction);
    data.set("search", filters.search);
    data.set("categoryId", "cat");
    applyAdvanced(data, draft);
    expect(Object.fromEntries(data)).toEqual({
      direction: "INCOME", search: "Oferta", status: "CANCELLED", cashboxId: "box", memberId: "member",
    });
  });

  it("resets advanced choices without clearing movement or text", () => {
    const data = new FormData();
    data.set("direction", "EXPENSE");
    data.set("search", "Material");
    applyAdvanced(data, advancedValues(filters));
    const clear = advancedValues({});
    applyAdvanced(data, clear);
    expect(Object.fromEntries(data)).toEqual({ direction: "EXPENSE", search: "Material" });
    expect(countAdvanced(clear)).toBe(0);
    expect(clear.status).toBe("ALL");
  });
});
