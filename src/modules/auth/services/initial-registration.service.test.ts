import { beforeEach, expect, it, vi } from "vitest";
import { getInitialRegistrationAvailability } from "./initial-registration.service";

const { from, listUsers } = vi.hoisted(() => ({ from: vi.fn(), listUsers: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from, auth: { admin: { listUsers } } }),
}));

beforeEach(() => { vi.resetAllMocks(); });

function table(hasRow: boolean, error: object | null = null) {
  const limit = vi.fn().mockResolvedValue({ data: hasRow ? [{ id: "test" }] : [], error });
  return { select: () => ({ limit }) };
}

it("uma igreja existente encerra a verificação sem consultar usuários ou perfis", async () => {
  from.mockReturnValue(table(true));
  await expect(getInitialRegistrationAvailability()).resolves.toEqual({ available: false, hasChurch: true });
  expect(from.mock.calls).toEqual([["churches"]]);
  expect(listUsers).not.toHaveBeenCalled();
});

it.each([[false, false, true], [true, false, false], [false, true, false]])(
  "sem igreja, verifica a existência de usuário (%s) e de perfil (%s)", async (user, profile, available) => {
    from.mockImplementation(name => table(name === "profiles" && profile));
    listUsers.mockResolvedValue({ data: { users: user ? [{}] : [] }, error: null });
    await expect(getInitialRegistrationAvailability()).resolves.toEqual({ available, hasChurch: false });
  },
);

it.each(["churches", "profiles", "users"])("mantém o cadastro fechado se a leitura de %s falhar", async source => {
  const error = { code: "PGRST303" };
  const info = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    from.mockImplementation(name => table(false, source === name ? error : null));
    listUsers.mockResolvedValue({ data: { users: [] }, error: source === "users" ? error : null });
    await expect(getInitialRegistrationAvailability()).rejects.toThrow("INITIAL_REGISTRATION_CHECK_FAILED");
  } finally { info.mockRestore(); }
});
