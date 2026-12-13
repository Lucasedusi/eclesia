import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { loadMemberFinancialData } from "./member-financial-data.service";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ client: vi.fn(), units: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/modules/finance/services/finance-access.service", () => ({
  listFinanceUnits: mocks.units,
}));
const memberId = "00000000-0000-4000-8000-000000000001";
const categoryId = "00000000-0000-4000-8000-000000000002";
const otherCategoryId = "00000000-0000-4000-8000-000000000003";
const churchId = "00000000-0000-4000-8000-000000000004";
const unitId = "00000000-0000-4000-8000-000000000005";
const context = {
  church: { id: churchId },
  access: { scope: "CHURCH" },
  permissions: ["finance.view", "members.view_basic"],
} as AuthContext;
function database(
  options: {
    missing?: boolean;
    foreign?: boolean;
    foreignCategory?: boolean;
    duplicate?: boolean;
    noMembership?: boolean;
    count?: number;
    wrongUnit?: boolean;
  } = {},
) {
  const calls: {
    table: string;
    columns?: string;
    filters: [string, unknown][];
  }[] = [];
  const from = vi.fn((table: string) => {
    const call = { table, columns: "", filters: [] as [string, unknown][] };
    calls.push(call);
    const q = {
      select: (c: string) => {
        call.columns = c;
        return q;
      },
      eq: (k: string, v: unknown) => {
        call.filters.push([k, v]);
        return q;
      },
      is: (k: string, v: unknown) => {
        call.filters.push([k, v]);
        return q;
      },
      maybeSingle: async () => {
        return {
          data: options.missing || (table === "member_ministries" && options.noMembership)
            ? null
            : {
                id: memberId,
                full_name: "Ana",
                member_code: "001",
                congregation_id: unitId,
                congregation: { region_id: "region" },
              },
          error: null,
        };
      },
    };
    return q;
  });
  mocks.rpc.mockImplementation(async (_, args) => {
    const selected = args.p_filters.categoryId;
    if (selected && selected !== otherCategoryId) return { error: { message: "NOT_FOUND" } };
    if (options.count && options.count > 10000) return { error: { message: "TOO_LARGE" } };
    const items = Array.from({ length: 501 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(options.duplicate ? 0 : i).padStart(12, "0")}`,
      unitId: options.wrongUnit ? memberId : unitId,
      transactionNumber: null, description: null, paymentMethod: null,
      transactionType: i === 1 ? "EXPENSE" : "INCOME",
      status: i === 2 ? "CANCELLED" : "CONFIRMED",
      amountCents: 10,
      transactionDate: "2026-11-01",
      category: "Dízimo",
      categoryId: i === 1 || i === 2 ? otherCategoryId : categoryId,
    })).filter(item =>
      (!selected || item.categoryId === selected) &&
      (!args.p_income_only || item.transactionType === "INCOME") &&
      (!args.p_confirmed_only || item.status === "CONFIRMED"),
    );
    return { data: {
      churchId: options.foreign || options.foreignCategory ? memberId : churchId,
      memberId, items, total: options.count ?? items.length,
      categoryId: selected || null, category: selected ? "Outras ofertas" : null,
    }, error: null };
  });
  mocks.client.mockResolvedValue({ from, rpc: mocks.rpc });
  return calls;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.units.mockResolvedValue([
    { id: unitId, capabilities: { view: true } },
    { id: "hidden", capabilities: { view: false } },
  ]);
});
describe("member financial data", () => {
  it("filters mobile cards to income in the snapshot and keeps cancelled income out of the KPI", async () => {
    database();
    const data = await loadMemberFinancialData(context, memberId, {}, { incomeOnly: true });
    expect(mocks.rpc).toHaveBeenCalledWith("get_member_finance_export", expect.objectContaining({ p_income_only: true }));
    expect(data.items).toHaveLength(500);
    expect(data.items.every(item => item.transactionType === "INCOME")).toBe(true);
    expect(data.summary).toMatchObject({ incomeCents: 4990, cancelledCents: 10, expenseCents: 0 });
  });
  it("limits contributor statements to confirmed income at the database in the snapshot", async () => {
    database();
    const result = await loadMemberFinancialData(
      context,
      memberId,
      {},
      { confirmedIncomeOnly: true },
    );
    expect(result.items).toHaveLength(499);
    expect(result.summary).toEqual({
      incomeCents: 4990,
      expenseCents: 0,
      cancelledCents: 0,
      pendingCents: 0,
    });
    expect(mocks.rpc).toHaveBeenCalledWith("get_member_finance_export", expect.objectContaining({ p_income_only: true, p_confirmed_only: true }));
  });
  it("combines category and dates before export and calculating totals", async () => {
    database();
    const result = await loadMemberFinancialData(context, memberId, {
      categoryId: otherCategoryId,
      dateFrom: "2026-11-01",
      dateTo: "2026-11-30",
    });
    expect(result.items).toHaveLength(2);
    expect(result.summary).toEqual({
      incomeCents: 0,
      expenseCents: 10,
      cancelledCents: 10,
      pendingCents: 0,
    });
    expect(result.category).toBe("Outras ofertas");
    expect(result).not.toHaveProperty("categories");
    expect(mocks.rpc).toHaveBeenCalledWith("get_member_finance_export", {
      p_church_id: churchId, p_member_id: memberId, p_income_only: false, p_confirmed_only: false,
      p_filters: { categoryId: otherCategoryId, dateFrom: "2026-11-01", dateTo: "2026-11-30" },
    });
  });
  it("rejects a foreign or unavailable category without reading transactions", async () => {
    const calls = database();
    await expect(
      loadMemberFinancialData(context, memberId, {
        categoryId: "00000000-0000-4000-8000-000000000099",
      }),
    ).rejects.toThrow("NOT_FOUND");
    expect(calls.some((c) => c.table === "financial_transactions")).toBe(false);
  });
  it("fails closed when a category belongs to another church", async () => {
    const calls = database({ foreignCategory: true });
    await expect(loadMemberFinancialData(context, memberId, {
      categoryId: otherCategoryId,
    })).rejects.toThrow("UNAVAILABLE");
    expect(calls.some((c) => c.table === "financial_transactions")).toBe(false);
  });
  it("rejects malformed category identifiers before database access", async () => {
    database();
    await expect(
      loadMemberFinancialData(context, memberId, { categoryId: "invalid" }),
    ).rejects.toThrow();
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it("reads a single snapshot and totals confirmed movements in cents", async () => {
    database();
    const result = await loadMemberFinancialData(context, memberId, {});
    expect(mocks.rpc).toHaveBeenCalledWith("get_member_finance_export", expect.objectContaining({ p_church_id: churchId, p_member_id: memberId }));
    expect(result.items).toHaveLength(501);
    expect(result.summary).toMatchObject({
      incomeCents: 4990,
      expenseCents: 10,
      cancelledCents: 10,
    });
    expect(result.items[0].category).toBe("Dízimo");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("denies access before financial reads when permission or member scope is missing", async () => {
    await expect(
      loadMemberFinancialData({ ...context, permissions: [] }, memberId, {}),
    ).rejects.toThrow("FORBIDDEN");
    expect(mocks.client).not.toHaveBeenCalled();
    const calls = database({ missing: true });
    await expect(
      loadMemberFinancialData(context, memberId, {}),
    ).rejects.toThrow("NOT_FOUND");
    expect(calls.some((c) => c.table === "financial_transactions")).toBe(false);
  });
  it.each([{ foreign: true }, { duplicate: true }, { count: 502 }, { wrongUnit: true }])(
    "rejects inconsistent results %j",
    async (options) => {
      database(options);
      await expect(
        loadMemberFinancialData(context, memberId, {}),
      ).rejects.toThrow("UNAVAILABLE");
    },
  );
  it("rejects invalid dates instead of broadening the period", async () => {
    database();
    await expect(
      loadMemberFinancialData(context, memberId, { dateFrom: "2026-02-30" }),
    ).rejects.toThrow();
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it("enforces the selected congregation scope even with a broader grant", async () => {
    database();
    await expect(
      loadMemberFinancialData(
        {
          ...context,
          access: {
            ...context.access,
            scope: "CONGREGATION",
            congregationId: "other",
          },
        },
        memberId,
        {},
      ),
    ).rejects.toThrow("NOT_FOUND");
  });
});

it("checks the active ministry link before allowing a member finance read", async () => {
  const ministryContext = {
    ...context,
    permissions: [...context.permissions, "ministries.view"],
    access: {
      ...context.access,
      scope: "MINISTRY" as const,
      ministryId: "ministry",
    },
  };
  const calls = database();
  await expect(
    loadMemberFinancialData(ministryContext, memberId, {}),
  ).resolves.toMatchObject({ member: { id: memberId } });
  expect(calls.find((c) => c.table === "member_ministries")?.filters).toEqual(
    expect.arrayContaining([
      ["church_id", churchId],
      ["member_id", memberId],
      ["ministry_id", "ministry"],
      ["status", "ACTIVE"],
      ["deleted_at", null],
    ]),
  );
  database({ noMembership: true });
  await expect(
    loadMemberFinancialData(ministryContext, memberId, {}),
  ).rejects.toThrow("NOT_FOUND");
});
it("only allows archived member lookup for users with restore permission", async () => {
  const regular = database();
  await loadMemberFinancialData(context, memberId, {});
  expect(regular.find((c) => c.table === "members")?.filters).toContainEqual([
    "deleted_at",
    null,
  ]);
  const restoring = database();
  await loadMemberFinancialData(
    { ...context, permissions: [...context.permissions, "members.restore"] },
    memberId,
    {},
  );
  expect(
    restoring.find((c) => c.table === "members")?.filters,
  ).not.toContainEqual(["deleted_at", null]);
});
it("rejects oversized periods without truncating transactions", async () => {
  database({ count: 10001 });
  await expect(loadMemberFinancialData(context, memberId, {})).rejects.toThrow(
    "TOO_LARGE",
  );
});
it("labels open ended periods accurately", async () => {
  database();
  expect(
    (
      await loadMemberFinancialData(context, memberId, {
        dateFrom: "2026-11-01",
      })
    ).period,
  ).toBe("A partir de 01/11/2026");
});
