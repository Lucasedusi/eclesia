import { beforeEach, expect, it, vi } from "vitest";
import type { FinanceContext } from "../types/finance.types";
import { listFinanceEntryCatalogs, listImportAccounts } from "./finance-catalog.service";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  rpc: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(), is: vi.fn(), order: vi.fn(), range: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db }));

const context = {
  churchId: "20000000-0000-4000-8000-000000000001",
  congregationId: "30000000-0000-4000-8000-000000000001",
  capabilities: { view: true, create: true },
} as FinanceContext;

beforeEach(() => {
  vi.clearAllMocks();
  for (const builder of [db.from, db.select, db.eq, db.is, db.order]) builder.mockReturnValue(db);
});

it("uses a single authenticated catalog call with the current church and unit", async () => {
  const data = { departments: [], cashboxes: [], categories: [], classifications: [], paymentMethods: [] };
  db.rpc.mockResolvedValue({ data, error: null });
  expect(await listFinanceEntryCatalogs(context)).toEqual(data);
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith("get_finance_entry_catalogs", {
    p_church_id: context.churchId, p_unit: context.congregationId,
  });
  expect(db.from).not.toHaveBeenCalled();
});

it("only reads the fields displayed in the active bank account selector", async () => {
  db.range.mockResolvedValue({ count: 1, data: [{ id: "a", name: "Banco", bank_name: null, account_number: "001" }], error: null });
  expect(await listImportAccounts(context)).toEqual([
    { id: "a", name: "Banco", bankName: null, accountNumber: "001" },
  ]);
  expect(db.from).toHaveBeenCalledExactlyOnceWith("financial_cashboxes");
  expect(db.select).toHaveBeenCalledWith("id,name,bank_name,account_number", { count: "exact" });
  expect(db.order.mock.calls).toEqual([["name"], ["id"]]);
  expect(db.range).toHaveBeenCalledWith(0, 999);
  expect(db.eq.mock.calls).toEqual([
    ["church_id", context.churchId], ["congregation_id", context.congregationId],
    ["cashbox_type", "BANK_ACCOUNT"], ["status", "ACTIVE"],
  ]);
  expect(db.is).toHaveBeenCalledWith("deleted_at", null);
});

it("does not fetch catalogs for denied contexts or expose bank accounts to viewers", async () => {
  const denied = { ...context, capabilities: { ...context.capabilities, view: false } };
  await expect(listFinanceEntryCatalogs(denied)).rejects.toThrow("FORBIDDEN");
  await expect(listImportAccounts(denied)).rejects.toThrow("FORBIDDEN");
  await expect(listImportAccounts({ ...context, capabilities: { ...context.capabilities, create: false } }))
    .rejects.toThrow("FORBIDDEN");
  expect(db.from).not.toHaveBeenCalled();
  expect(db.rpc).not.toHaveBeenCalled();
});

it("rejects partial entry catalogs and repeated identifiers", async () => {
  const department = { id: crypto.randomUUID(), name: "Financeiro", status: "ACTIVE" };
  const complete = { departments: [department, department], cashboxes: [], categories: [], classifications: [], paymentMethods: [] };
  for (const data of [{ departments: [] }, complete]) {
    db.rpc.mockResolvedValueOnce({ data, error: null });
    await expect(listFinanceEntryCatalogs(context)).rejects.toThrow("UNAVAILABLE");
  }
});
