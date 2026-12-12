import { beforeEach, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { getMemberFinance } from "./member.service";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), is: vi.fn(), maybeSingle: vi.fn(), rpc: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => db }));

const churchId = crypto.randomUUID();
const memberId = crypto.randomUUID();
const unit = crypto.randomUUID();
const categoryId = crypto.randomUUID();
const context = {
  church: { id: churchId }, access: { scope: "CHURCH" },
  permissions: ["finance.view", "members.view_basic"],
} as AuthContext;
const summary = { incomeCents: 2500, expenseCents: 0, cancelledCents: 0, pendingCents: 0 };
const data = {
  memberId, churchId, page: 2, total: 25, summary,
  categories: [{ id: categoryId, name: "Oferta" }],
  items: Array.from({ length: 5 }, () => ({
    id: crypto.randomUUID(), transactionNumber: null, transactionType: "INCOME",
    description: null, amountCents: 101, transactionDate: "2026-10-01",
    status: "CONFIRMED", category: "Oferta", paymentMethod: null,
  })),
};

beforeEach(() => {
  vi.resetAllMocks();
  for (const method of [db.from, db.select, db.eq, db.is]) method.mockReturnValue(db);
  db.maybeSingle.mockResolvedValue({ data: { id: memberId, congregation_id: unit }, error: null });
  db.rpc.mockResolvedValue({ data, error: null });
});

it("uses one page call after checking the member and keeps whole-period totals", async () => {
  const result = await getMemberFinance(context, memberId, 99, { dateFrom: "2026-10-01", categoryId }, true);
  expect(result).toMatchObject({ page: 2, total: 25, pageCount: 2, summary, category: "Oferta", period: "A partir de 01/10/2026" });
  expect(result.items).toHaveLength(5);
  expect(result.items[0].amount).toBe(1.01);
  expect(db.from).toHaveBeenCalledExactlyOnceWith("members");
  expect(db.rpc).toHaveBeenCalledExactlyOnceWith("get_member_finance_page", {
    p_church_id: churchId, p_member_id: memberId, p_page: 99, p_income_only: true,
    p_filters: { dateFrom: "2026-10-01", dateTo: "", categoryId },
  });
});
it("keeps the first page for an empty period", async () => {
  db.rpc.mockResolvedValueOnce({ data: { ...data, total: 0, page: 1, items: [], summary: { ...summary, incomeCents: 0 } } });
  expect(await getMemberFinance(context, memberId, 0)).toMatchObject({ total: 0, page: 1, pageCount: 0 });
});
it("rejects unauthorized scopes and injected filters before any page read", async () => {
  await expect(getMemberFinance({ ...context, permissions: [] }, memberId)).rejects.toThrow("FORBIDDEN");
  await expect(getMemberFinance({ ...context, access: { ...context.access, scope: "CONGREGATION", congregationId: crypto.randomUUID() } }, memberId)).rejects.toThrow("NOT_FOUND");
  await expect(getMemberFinance(context, memberId, 1, { churchId })).rejects.toThrow();
  expect(db.rpc).not.toHaveBeenCalled();
});
it("rejects cross-tenant, inconsistent, duplicate or incomplete pages", async () => {
  for (const patch of [
    { memberId: crypto.randomUUID() }, { churchId: crypto.randomUUID() }, { items: data.items.slice(1) },
    { items: Array(5).fill(data.items[0]) }, { page: 1 }, { summary: { ...summary, incomeCents: 0.5 } },
    { items: data.items.map(item => ({ ...item, transactionType: "EXPENSE" })) },
  ]) {
    db.rpc.mockResolvedValueOnce({ data: { ...data, ...patch }, error: null });
    await expect(getMemberFinance(context, memberId, 2, {}, true)).rejects.toThrow("UNAVAILABLE");
  }
});
it("never falls back to downloading the entire history on a database error", async () => {
  db.rpc.mockResolvedValueOnce({ data: null, error: { message: "TOO_LARGE" } });
  await expect(getMemberFinance(context, memberId)).rejects.toThrow("TOO_LARGE");
  expect(db.from).toHaveBeenCalledExactlyOnceWith("members");
});
