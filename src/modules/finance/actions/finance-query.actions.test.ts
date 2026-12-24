import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ context: vi.fn(), review: vi.fn(), full: vi.fn() }));
vi.mock("next/navigation", () => ({ unstable_rethrow: () => {} }));
vi.mock("../services/finance-access.service", () => ({ requireFinanceContext: m.context }));
vi.mock("../services/finance-transaction-review.service", () => ({ readFinanceReviewKey: m.review }));
vi.mock("../services/finance-query.service", () => ({ getFinanceTransaction: m.full }));
import { reviewFinanceTransactionAction } from "./finance-query.actions";

const unit = "40000000-0000-4000-8000-000000000002";
const id = "30000000-0000-4000-8000-000000000003";
const key = "b".repeat(64);
const context = { churchId: "resolved", congregationId: unit };

beforeEach(() => {
  vi.resetAllMocks();
  m.context.mockResolvedValue(context);
});

it("skips a full load only after checking the open record with current finance access", async () => {
  m.review.mockResolvedValue(key);
  expect(await reviewFinanceTransactionAction(unit, id, key)).toEqual({ ok: true, data: { kind: "unchanged" } });
  expect(m.context).toHaveBeenCalledWith({ congregationId: unit, permission: "finance.view" });
  expect(m.review).toHaveBeenCalledWith(context, id);
  expect(m.full).not.toHaveBeenCalled();
});
it.each([null, "a".repeat(64)])("loads a fresh detail once for a different or incomplete review %s", async current => {
  m.review.mockResolvedValue(current);
  m.full.mockResolvedValue({ id, revision: 2 });
  expect(await reviewFinanceTransactionAction(unit, id, key)).toEqual({
    ok: true, data: { kind: "updated", detail: { id, revision: 2 } },
  });
  expect(m.full).toHaveBeenCalledExactlyOnceWith(context, id);
});
it("rejects malformed identifiers and comparison keys", async () => {
  for (const args of [["invalid", id, key], [unit, "invalid", key], [unit, id, "a"]]) {
    expect(await reviewFinanceTransactionAction(args[0], args[1], args[2])).toMatchObject({ ok: false, code: "INVALID_INPUT" });
  }
  expect(m.review).not.toHaveBeenCalled();
  expect(m.full).not.toHaveBeenCalled();
});
it("never uses the reference as a credential after losing access", async () => {
  m.context.mockRejectedValue(new Error("FORBIDDEN"));
  expect(await reviewFinanceTransactionAction(unit, id, key)).toMatchObject({ ok: false, code: "FORBIDDEN" });
  expect(m.review).not.toHaveBeenCalled();
  expect(m.full).not.toHaveBeenCalled();
});
it("surfaces a temporary failure safely without a second query", async () => {
  m.review.mockRejectedValue(new Error("internal"));
  const result = await reviewFinanceTransactionAction(unit, id, key);
  expect(result).toMatchObject({ ok: false, code: "UNAVAILABLE" });
  expect(JSON.stringify(result)).not.toContain("internal");
  expect(m.full).not.toHaveBeenCalled();
});
