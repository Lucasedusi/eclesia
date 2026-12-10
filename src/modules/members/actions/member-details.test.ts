import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), auth: { getClaims: vi.fn() } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: () => db }));
vi.mock("next/headers", () => ({ cookies: () => ({ get: () => ({ value: "church" }) }) }));
vi.mock("next/cache", () => ({ io: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw Error(path); } }));

import { getMemberDetailsAction } from "./member.actions";

const memberId = "a0000000-0000-4000-8000-000000000001";
const context = {
  profile: { id: "user", status: "ACTIVE" },
  accesses: [{ id: "access", church_id: "church", church: { id: "church" }, role: "SECRETARY", access_scope: "CONGREGATION" }],
  selected_access_id: "access",
  permissions: ["members.view_basic"],
};

describe("abertura autorizada da ficha", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("SUPABASE_SECRET_KEY", "only-for-tests");
    db.auth.getClaims.mockResolvedValue({ data: { claims: {
      sub: "user", session_id: "login", amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
    } } });
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("bloqueia a ficha antes da RPC quando só o JWT foi renovado", async () => {
    const now = Math.floor(Date.now() / 1000);
    db.auth.getClaims.mockResolvedValue({ data: { claims: {
      sub: "user", session_id: "login", iat: now, amr: [{ method: "password", timestamp: now - 1801 }],
    } } });
    await expect(getMemberDetailsAction(memberId)).rejects.toThrow("/login");
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("usa uma única consulta e só devolve a ficha ao navegador", async () => {
    db.rpc.mockResolvedValue({ data: { access_context: context, member: {
      id: memberId, cpf: "00000000191", whatsapp: "11999998888", landline: null,
    } }, error: null });
    expect(await getMemberDetailsAction(memberId)).toEqual({ success: true, data: {
      id: memberId, cpf: "000.000.001-91", whatsapp: "(11) 99999-8888", landline: null,
    } });
    expect(db.rpc).toHaveBeenCalledExactlyOnceWith("get_member_details_with_access_context", {
      p_member_id: memberId, p_preferred_church_id: "church",
    });
  });

  it("mantém a navegação de acesso negado quando a permissão foi revogada", async () => {
    db.rpc.mockResolvedValue({ data: { access_context: { ...context, permissions: [] }, member: null }, error: null });
    await expect(getMemberDetailsAction(memberId)).rejects.toThrow("/acesso-negado");
    expect(db.rpc).toHaveBeenCalledTimes(1);
  });

  it("redireciona uma sessão anônima antes de chamar o banco", async () => {
    db.auth.getClaims.mockResolvedValue({ data: null, error: {} });
    await expect(getMemberDetailsAction(memberId)).rejects.toThrow("/login");
    expect(db.rpc).not.toHaveBeenCalled();
  });
});
