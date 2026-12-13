import { beforeEach, expect, it, vi } from "vitest";
import { checkFinanceOperation } from "./finance-recovery.actions";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), units: vi.fn(), from: vi.fn(), read: vi.fn(),
}));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.auth }));
vi.mock("../services/finance-access.service", () => ({ listFinanceUnits: mocks.units }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: mocks.from }) }));

const key = crypto.randomUUID();
const query = {
  select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(),
  is: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(), gte: vi.fn().mockReturnThis(),
  maybeSingle: mocks.read,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ church: { id: "church" }, profile: { id: "actor" } });
  mocks.units.mockResolvedValue([
    { id: "visible", capabilities: { view: true } },
    { id: "hidden", capabilities: { view: false } },
  ]);
  mocks.from.mockReturnValue(query);
  mocks.read.mockResolvedValue({ data: { operation_key: key }, error: null });
});

it("confirms only a recent committed operation of the caller in a visible unit", async () => {
  expect(await checkFinanceOperation(key)).toBe(true);
  expect(mocks.auth).toHaveBeenCalledWith("finance.view");
  expect(mocks.from).toHaveBeenCalledWith("financial_operations");
  expect(query.select).toHaveBeenCalledWith("operation_key");
  expect(query.eq.mock.calls).toEqual([["church_id", "church"], ["created_by", "actor"], ["operation_key", key]]);
  expect(query.in).toHaveBeenCalledWith("congregation_id", ["visible"]);
  expect(query.is).toHaveBeenCalledWith("deleted_at", null);
  expect(query.not).toHaveBeenCalledWith("result", "is", null);
  expect(query.gte).toHaveBeenCalledWith("created_at", expect.any(String));
});

it("does not report a confirmation on malformed input or revoked access", async () => {
  expect(await checkFinanceOperation({ operationKey: key, churchId: "other" })).toBe(false);
  expect(mocks.auth).not.toHaveBeenCalled();
  mocks.units.mockResolvedValueOnce([]);
  expect(await checkFinanceOperation(key)).toBe(false);
  mocks.auth.mockRejectedValueOnce(new Error("FORBIDDEN"));
  expect(await checkFinanceOperation(key)).toBe(false);
  expect(mocks.from).not.toHaveBeenCalled();
});

it("treats absence, inconsistent rows and network errors as inconclusive", async () => {
  mocks.read.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({
    data: { operation_key: crypto.randomUUID() },
  }).mockRejectedValueOnce(new Error("offline"));
  for (let n = 0; n < 3; n++) expect(await checkFinanceOperation(key)).toBe(false);
});
