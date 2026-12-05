import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/modules/auth/types/auth.types";
import { getAuthorizedMemberList, memberListScopeKey } from "./authorized-member-list.service";
import { normalizeMemberListParams } from "./member.service";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ requireAccess: vi.fn(), rpc: vi.fn() }));
vi.mock("@/modules/auth/services/access-context.service", () => ({ requireAccessContext: mocks.requireAccess }));
const context = { access: { id: "access", scope: "CHURCH", role: "ADMIN" }, permissions: ["members.view_basic"] } as AuthContext;
const request = { accessId: context.access.id, scopeKey: memberListScopeKey(context) };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAccess.mockImplementation(async (_permission, read) => {
    await read({ rpc: mocks.rpc }, "church");
    return context;
  });
});

describe("ações da lista de membros", () => {
  it("lê uma única página autorizada sem solicitar a contagem novamente", async () => {
    mocks.rpc.mockResolvedValue({ data: { rows: Array.from({ length: 21 }, (_, id) => ({ id })), access_context: {} } });
    const result = await getAuthorizedMemberList(normalizeMemberListParams({ page: 2 }), { ...request, recount: false });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("get_member_list_with_access_context", expect.objectContaining({
      p_count_only: false, p_preferred_church_id: "church", p_expected_access_id: "access",
    }));
    expect(result.rows.items).toHaveLength(20);
    expect(result.rows.hasNextPage).toBe(true);
  });

  it("entrega a busca mesmo enquanto o total atualizado ainda está pendente", async () => {
    const pending = Promise.withResolvers<{ data: number }>();
    mocks.rpc.mockImplementation((_rpc, args) => args.p_count_only ? pending.promise : Promise.resolve({ data: { rows: [], access_context: {} } }));
    const result = await getAuthorizedMemberList(normalizeMemberListParams({ search: "Teste" }), { ...request, recount: true });
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(result.rows.items).toEqual([]);
    pending.resolve({ data: 0 });
    expect(await result.total).toBe(0);
  });
});
