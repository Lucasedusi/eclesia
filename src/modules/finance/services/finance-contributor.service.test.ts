import { beforeEach, expect, it, vi } from "vitest";
import type { FinanceContext } from "../types/finance.types";
import { searchFinanceContributors } from "./finance-contributor.service";

vi.mock("server-only", () => ({}));
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc }) }));

const memberUnitId = "30000000-0000-4000-8000-000000000002";
const unit = "30000000-0000-4000-8000-000000000001";
const context = {
  churchId: "church",
  congregationId: unit,
  capabilities: { lookupContributors: true },
  auth: { access: { role: "TREASURER", scope: "CONGREGATION", congregationId: unit } },
} as FinanceContext;
const query = { kind: "NAME" as const, value: "Maria Silva" };

beforeEach(() => rpc.mockReset());

it("rejects unauthorized filters and wrong units before directory access", async () => {
  await expect(searchFinanceContributors(context, { ...query, memberUnitId })).rejects.toThrow("FORBIDDEN");
  await expect(searchFinanceContributors({ ...context, congregationId: memberUnitId }, query)).rejects.toThrow("FORBIDDEN");
  await expect(searchFinanceContributors({
    ...context, capabilities: { ...context.capabilities, lookupContributors: false },
  }, query)).rejects.toThrow("FORBIDDEN");
  await expect(searchFinanceContributors({
    ...context, auth: { ...context.auth, access: { ...context.auth.access, scope: "CHURCH" } },
  }, { ...query, memberUnitId })).rejects.toThrow("FORBIDDEN");
  expect(rpc).not.toHaveBeenCalled();
});

it("separates the administrator's member filter from the posting unit and strips unrelated fields", async () => {
  const person = {
    id: "50000000-0000-4000-8000-000000000001",
    name: "Maria da Silva", congregationName: "Unidade B", memberCode: null, suggestedClassificationId: null,
  };
  rpc.mockResolvedValue({ data: { hasMore: true, items: [{ ...person, privateField: "excluded" }] } });
  const admin: FinanceContext = {
    ...context,
    auth: { ...context.auth, access: { ...context.auth.access, role: "ADMIN", scope: "CHURCH" } },
  };
  expect(await searchFinanceContributors(admin, { ...query, memberUnitId, page: 2 }))
    .toEqual({ hasMore: true, items: [person] });
  expect(rpc).toHaveBeenCalledWith("lookup_finance_contributor_page", {
    p_kind: "NAME", p_value: "Maria Silva", p_church_id: "church", p_unit: unit,
    p_page: 2, p_member_unit: memberUnitId,
  });
});

it("rejects incomplete contributor pages", async () => {
  rpc.mockResolvedValue({ data: { items: [{}], hasMore: false } });
  await expect(searchFinanceContributors(context, query)).rejects.toThrow("UNAVAILABLE");
});
