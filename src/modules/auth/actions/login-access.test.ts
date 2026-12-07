import { beforeEach, expect, it, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { requireAccessContext } from "../services/access-context.service";
import { INITIAL_ACTION_STATE } from "../types/auth.types";
import { loginAction } from "./auth.actions";

const mocks = vi.hoisted(() => ({
  signInWithPassword: vi.fn(), getClaims: vi.fn(), rpc: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({ auth: mocks, rpc: mocks.rpc })),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "church" }) }) }));
vi.mock("next/cache", () => ({ io: async () => {} }));
vi.mock("next/navigation", () => ({
  RedirectType: { replace: "replace" }, redirect: (path: string) => { throw new Error(`redirect ${path}`); },
}));

beforeEach(() => {
  vi.clearAllMocks();
  const user = { id: "user", email: "user@example.invalid", user_metadata: { role: "ACCOUNTANT" } };
  mocks.signInWithPassword.mockResolvedValue({ data: { user, session: {} }, error: null });
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: user.id, email: user.email } }, error: null });
});

it.each([
  ["user", "ACTIVE", "ADMIN", "/"],
  ["user", "ACTIVE", "ACCOUNTANT", "/financeiro"],
  ["user", "BLOCKED", "ADMIN", "/acesso-indisponivel"],
  ["other-user", "ACTIVE", "ADMIN", "/acesso-indisponivel"],
])("resolve o destino pelo acesso do banco após a senha (%s, %s, %s)", async (id, status, role, path) => {
  mocks.rpc.mockResolvedValue({ error: null, data: {
    profile: { id, status }, selected_access_id: "access", permissions: [],
    accesses: [{ id: "access", church_id: "church", role, access_scope: "CHURCH", church: { id: "church" } }],
  } });
  const fields = new FormData();
  fields.set("email", "user@example.invalid");
  fields.set("password", "Exemplo123");
  await expect(loginAction(INITIAL_ACTION_STATE, fields)).rejects.toThrow(new Error(`redirect ${path}`));
  expect(mocks.signInWithPassword).toHaveBeenCalledOnce();
  expect(mocks.getClaims).not.toHaveBeenCalled();
  expect(createClient).toHaveBeenCalledOnce();
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("get_my_access_context", { p_preferred_church_id: "church" });
});

it("uma requisição protegida continua verificando a identidade antes de consultar o acesso", async () => {
  mocks.getClaims.mockResolvedValue({ data: null, error: { message: "expired" } });
  await expect(requireAccessContext()).rejects.toThrow("redirect /login");
  expect(mocks.getClaims).toHaveBeenCalledOnce();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
