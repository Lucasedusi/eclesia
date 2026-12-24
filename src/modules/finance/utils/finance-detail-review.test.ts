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
it("never replaces a newer transaction, cancellation or attendance with older route data", () => {
  expect(chooseDetailReview(detail, detail, { ...detail, revision: 1 })).toBe("load");
  expect(chooseDetailReview(detail, { ...detail, revision: 3 }, detail)).toBe("load");
  const cancelled = { ...detail, status: "CANCELLED" };
  expect(chooseDetailReview(cancelled, undefined, detail)).toBe("load");
  expect(chooseDetailReview(detail, cancelled, detail)).toBe("load");
  const grouped = { ...detail, attendanceId: "group", attendanceRevision: 3 };
  expect(chooseDetailReview(grouped, grouped, { ...grouped, attendanceRevision: 2 })).toBe("load");
  expect(chooseDetailReview(grouped, grouped, { ...grouped, attendanceRevision: null })).toBe("load");
});
it("only checks a matching row with a reference", () => {
  expect(chooseDetailReview(detail, { ...detail }, null)).toBe("check");
  expect(chooseDetailReview({ ...detail, reviewKey: undefined }, detail, null)).toBe("load");
  for (const row of [undefined, { ...detail, id: "b" }, { ...detail, revision: 3 }, { ...detail, status: "CANCELLED" }])
    expect(chooseDetailReview(detail, row, null)).toBe("load");
});
