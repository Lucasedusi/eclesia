import { expect, it } from "vitest";
import type { FinanceTransactionDetail } from "../types/finance-query.types";
import { chooseDetailReview } from "./finance-detail-review";

const detail = { id: "a", status: "CONFIRMED", revision: 2, reviewKey: "key" } as FinanceTransactionDetail;
it("does not reopen a closed selection or use a different record supplied by the route", () => {
  expect(chooseDetailReview(null, detail, detail)).toBe("skip");
  expect(chooseDetailReview(detail, detail, { ...detail, id: "b" })).toBe("check");
});
it("uses an already authorized route detail even if the record moved out of the filter", () => {
  expect(chooseDetailReview(detail, undefined, { ...detail, revision: 3 })).toBe("apply");
});
it("only checks a matching row with a reference", () => {
  expect(chooseDetailReview(detail, { ...detail }, null)).toBe("check");
  expect(chooseDetailReview({ ...detail, reviewKey: undefined }, detail, null)).toBe("load");
  for (const row of [undefined, { ...detail, id: "b" }, { ...detail, revision: 3 }, { ...detail, status: "CANCELLED" }])
    expect(chooseDetailReview(detail, row, null)).toBe("load");
});
