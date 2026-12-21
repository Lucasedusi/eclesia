import { beforeEach, expect, it, vi } from "vitest";
import { INITIAL_ACTION_STATE } from "../types/auth.types";
import { updateProfileAction } from "./auth.actions";

const { update, context } = vi.hoisted(() => ({ update: vi.fn(), context: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("../services/access-context.service", () => ({ requireAccessContext: context }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: () => ({ update }) }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  context.mockResolvedValue({ profile: { id: "self" }, access: { role: "ADMIN" } });
  update.mockReturnValue({
    eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(),
    maybeSingle: async () => ({ data: { id: "self" }, error: null }),
  });
});

function save(fields: Record<string, string> = {}) {
  const form = new FormData();
  form.set("fullName", "Pessoa de Teste");
  form.set("displayName", "Teste");
  form.set("whatsapp", "");
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return updateProfileAction(INITIAL_ACTION_STATE, form);
}

it("preserva telefone, idioma e fuso ausentes no envio móvel", async () => {
  expect((await save()).status).toBe("success");
  expect(update.mock.calls[0][0]).toStrictEqual({
    full_name: "Pessoa de Teste", display_name: "Teste", whatsapp: null,
  });
});

it("no desktop permite limpar o telefone e atualizar preferências", async () => {
  expect((await save({ phone: "", locale: "pt-BR", timezone: "America/Manaus" })).status).toBe("success");
  expect(update).toHaveBeenCalledWith(expect.objectContaining({
    phone: null, locale: "pt-BR", timezone: "America/Manaus",
  }));
});

it("valida os campos de desktop quando enviados", async () => {
  expect((await save({ phone: "1".repeat(25), locale: "x", timezone: "x" })).status).toBe("error");
  expect(update).not.toHaveBeenCalled();
});

it("mantém o perfil de consulta sem gravação", async () => {
  context.mockResolvedValue({ profile: { id: "self" }, access: { role: "VIEWER" } });
  expect((await save()).status).toBe("error");
  expect(update).not.toHaveBeenCalled();
});
