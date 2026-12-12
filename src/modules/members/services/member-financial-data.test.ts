import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { loadMemberFinancialData } from "./member-financial-data.service";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ client: vi.fn(), units: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/modules/finance/services/finance-access.service", () => ({
  listFinanceUnits: mocks.units,
}));
const memberId = "00000000-0000-4000-8000-000000000001";
const categoryId = "00000000-0000-4000-8000-000000000002";
const otherCategoryId = "00000000-0000-4000-8000-000000000003";
const context = {
  church: { id: "church" },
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
    const rows = Array.from({ length: 501 }, (_, i) => ({
      id: String(options.duplicate ? 0 : i),
      church_id: options.foreign ? "other" : "church",
      member_id: memberId,
      congregation_id: "unit",
      transaction_type: i === 1 ? "EXPENSE" : "INCOME",
      status: i === 2 ? "CANCELLED" : "CONFIRMED",
      amount: "0.10",
      transaction_date: "2026-11-01",
      category_name: "Dízimo",
      category_id: i === 1 || i === 2 ? otherCategoryId : categoryId,
      category: { name: "Categoria renomeada" },
    }));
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
      in: (k: string, v: unknown) => {
        call.filters.push([k, v]);
        return q;
      },
      gte: (k: string, v: unknown) => {
        call.filters.push([k, v]);
        return q;
      },
      lte: (k: string, v: unknown) => {
        call.filters.push([k, v]);
        return q;
      },
      order: () => q,
      range: async (a: number, b: number) => {
        const selected = call.filters.find(([k]) => k === "category_id")?.[1];
        let filtered = selected
          ? rows.filter((r) => r.category_id === selected)
          : rows;
        if (call.filters.some(([k]) => k === "transaction_type"))
          filtered = filtered.filter((r) => r.transaction_type === "INCOME");
        if (call.filters.some(([k]) => k === "status"))
          filtered = filtered.filter((r) => r.status === "CONFIRMED");
        return {
          data: filtered.slice(a, b + 1),
          count: options.count ?? filtered.length,
          error: null,
        };
      },
      maybeSingle: async () => {
        if (table === "financial_categories") {
          const id = call.filters.find(([k]) => k === "id")?.[1];
          return {
            data: id === otherCategoryId
              ? { id, church_id: options.foreignCategory ? "other" : "church", name: "Outras ofertas" }
              : null,
            error: null,
          };
        }
        return {
          data: options.missing || (table === "member_ministries" && options.noMembership)
            ? null
            : {
                id: memberId,
                full_name: "Ana",
                member_code: "001",
                congregation_id: "unit",
                congregation: { region_id: "region" },
              },
          error: null,
        };
      },
    };
    return q;
  });
  mocks.client.mockResolvedValue({ from });
  return calls;
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.units.mockResolvedValue([
    { id: "unit", capabilities: { view: true } },
    { id: "hidden", capabilities: { view: false } },
  ]);
});
describe("member financial data", () => {
  it("filters mobile cards to income before pagination and keeps cancelled income out of the KPI", async () => {
    const calls = database();
    const data = await loadMemberFinancialData(context, memberId, {}, { incomeOnly: true });
    expect(calls.find(call => call.table === "financial_transactions")?.filters).toContainEqual(["transaction_type", "INCOME"]);
    expect(data.items).toHaveLength(500);
    expect(data.items.every(item => item.transactionType === "INCOME")).toBe(true);
    expect(data.summary).toMatchObject({ incomeCents: 4990, cancelledCents: 10, expenseCents: 0 });
  });
  it("limits contributor statements to confirmed income at the database before pagination", async () => {
    const calls = database();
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
    expect(
      calls.find((c) => c.table === "financial_transactions")?.filters,
    ).toEqual(
      expect.arrayContaining([
        ["transaction_type", "INCOME"],
        ["status", "CONFIRMED"],
      ]),
    );
  });
  it("combines category and dates before paging and calculating totals", async () => {
    const calls = database();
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
    expect(
      calls.find((c) => c.table === "financial_categories")?.filters,
    ).toEqual(
      expect.arrayContaining([
        ["church_id", "church"],
        ["id", otherCategoryId],
        ["deleted_at", null],
      ]),
    );
    expect(
      calls.find((c) => c.table === "financial_transactions")?.filters,
    ).toEqual(
      expect.arrayContaining([
        ["church_id", "church"],
        ["member_id", memberId],
        ["congregation_id", ["unit"]],
        ["category_id", otherCategoryId],
        ["transaction_date", "2026-11-01"],
        ["transaction_date", "2026-11-30"],
      ]),
    );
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
  it("reads all pages, uses unambiguous category relation and totals confirmed movements in cents", async () => {
    const calls = database();
    const result = await loadMemberFinancialData(context, memberId, {});
    expect(calls.some((c) => c.table === "financial_categories")).toBe(false);
    expect(result.items).toHaveLength(501);
    expect(result.summary).toMatchObject({
      incomeCents: 4990,
      expenseCents: 10,
      cancelledCents: 10,
    });
    expect(result.items[0].category).toBe("Dízimo");
    const query = calls.find((c) => c.table === "financial_transactions")!;
    expect(query.columns).toContain("financial_categories!finance_tx_category");
    expect(query.filters).toEqual(
      expect.arrayContaining([
        ["church_id", "church"],
        ["member_id", memberId],
        ["congregation_id", ["unit"]],
        ["deleted_at", null],
      ]),
    );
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
  it.each([{ foreign: true }, { duplicate: true }])(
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
      ["church_id", "church"],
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
